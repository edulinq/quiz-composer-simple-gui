import * as api from './api.js';
import * as qclib from './qclib.js';

import * as edq from '/static/vendor/edq/js/edq.min.mjs';

const NO_SAVE_FORMAT = '__no_save__';
const SOURCE_FORMAT = '__source__';
const NON_OUTPUT_FORMATS = [
    NO_SAVE_FORMAT,
    SOURCE_FORMAT,
];

const MIME_PREFIX_IMG = ['image'];
const MIME_IMG = [];

const MIME_PREFIX_OBJECT = [];
const MIME_OBJECT = ['application/pdf'];

const MIME_PREFIX_CODE = ['text'];
const MIME_CODE = [
    'application/json',
    'application/x-tex',
];

const FORMAT_TEX_PDF = 'tex/pdf';

const FORMAT_TO_MIME = {
    'md': 'text/markdown',
    'json': 'application/json',
    'html': 'text/html',
    'canvas': 'text/html',
    'tex': 'application/x-tex',
    'pdf': 'application/pdf',
};

const DEFAULT_ACE_MODE = 'text';
const EXTENSION_TO_ACE_MODE = {
    '.html': 'html',
    '.json': 'json5',
    '.md': 'markdown',
    '.tex': 'latex',
};

// {format: label, ...}
const FORMAT_OPTIONS_EMPTY = {
    [SOURCE_FORMAT]: '(save only)',
};

// {format: label, ...}
const FORMAT_OPTIONS_FULL = Object.assign({
    'md': 'Markdown',
    'json': 'JSON',
    'html': 'HTML',
    'canvas': 'Canvas',
    [FORMAT_TEX_PDF]: 'PDF / TeX',
}, FORMAT_OPTIONS_EMPTY);

// The required information to identify a tab.
class TabContext {
    path;
    format;

    constructor(path, format) {
        this.path = path;
        this.format = format;
    }
}

// An editor area that supports multiple pannels.
class Editor {
    runtime = undefined;

    element = undefined;
    controlsElement = undefined;
    layoutElement = undefined;

    layout = undefined;

    // Existing/open tabs (even if they are not displayed.
    // {path: {format: layout component (tab), ...}, ...}.
    activeTabs = undefined;

    // The curently selected tab.
    // TabContext
    selectedContext = undefined;

    // Control settings for each source file.
    // These will be remembered and used to initialize the controls each time the file is opened.
    controlSettings = undefined;

    constructor(runtime) {
        this.runtime = runtime;
        this.activeTabs = {};
        this.selectedContext = undefined;
        this.controlSettings = {};

        this._initElements();

        this.layout = this._initLayout();
    }

    saveAndCompile() {
        if (this.selectedContext == null) {
            return;
        }

        let path = this.selectedContext.path;

        // Don't save a non-saving file.
        if (this.selectedContext.format === NO_SAVE_FORMAT) {
            return;
        }

        let targetFormats = [];

        // Add in any currently selected formats that can be compiled.
        let selectedFormat = this.controlSettings[path].format;
        if ((selectedFormat != null) && (selectedFormat.length > 0) && (!NON_OUTPUT_FORMATS.includes(selectedFormat))) {
            targetFormats.push(selectedFormat);
        }

        // Check all the formats this source file has output open for.
        // We will need to compile them all.
        for (const currentFormat in this.activeTabs[path]) {
            if (!NON_OUTPUT_FORMATS.includes(currentFormat)) {
                targetFormats.push(currentFormat);
            }
        }

        // Choose what to put the loading overlay on top of.
        // If there is a source editor open for this path, use that.
        // Otherwise, use the full editor.
        let loadingOverlayTarget = this.element;
        if (this._hasActiveTab(path, SOURCE_FORMAT)) {
            loadingOverlayTarget = this._getActiveTab(path, SOURCE_FORMAT).getElement()[0];
        }

        // Save then compile all open formats.
        let self = this;
        let savePromise = this._save(path)
            .then(function(saveResult) {
                if (targetFormats.length === 0) {
                    return;
                }

                return api.compile(path, Array.from(targetFormats))
                    .then(function(result) {
                        for (const [format, data] of Object.entries(result)) {
                            self._openTab(path, data, format);
                        }
                    })
                ;
            })
            .catch(function(result) {
                edq.core.log.error(result);
            })
        ;

        edq.render.loading.withPromise(savePromise, loadingOverlayTarget);
    }

    openNoSaveFile(name, contents) {
        this._openTab(name, contents, NO_SAVE_FORMAT);
    }

    // Open a source file for editing.
    openSourceFile(path, contents) {
        // If there is already a tab open, switch to it.
        if (this._hasActiveTab(path, SOURCE_FORMAT)) {
            this._selectTab(path, SOURCE_FORMAT);
            return;
        }

        this._openTab(path, contents, SOURCE_FORMAT);
    }

    _initElements() {
        this.element = document.createElement('div');
        this.element.classList.add('editor');

        this.layoutElement = document.createElement('div');
        this.layoutElement.classList.add('layout');

        this.controlsElement = document.createElement('div');
        this.controlsElement.classList.add('controls', 'theme-secondary');
        this._initControls();

        this.element.replaceChildren(this.controlsElement, this.layoutElement);

        return this.element;
    }

    // Initialize the editor controls for the currently selected context.
    _initControls() {
        let self = this;

        if (this.selectedContext == null) {
            return;
        }

        let path = this.selectedContext.path;
        if (path == null) {
            return;
        }

        // Non-saving files don't have controls.
        if (this.selectedContext.format === NO_SAVE_FORMAT) {
            return;
        }

        let controls = [];

        // Check for existing settings for this path.
        if (!Object.hasOwn(this.controlSettings, path)) {
            this.controlSettings[path] = {
                'format': SOURCE_FORMAT,
            };
        }

        let settings = this.controlSettings[path];

        let saveButton = document.createElement('button');
        saveButton.textContent = 'Save & Compile';
        saveButton.disabled = (path == null);
        controls.push(saveButton);

        saveButton.addEventListener('click', function(event) {
            self.saveAndCompile();
        });

        let selectLabel = document.createElement('label');
        selectLabel.textContent = 'Compile as:';
        controls.push(selectLabel);

        let formatSelect = document.createElement('select');
        let allowedFormats = (edq.util.paths.ext(path) === '.json') ? FORMAT_OPTIONS_FULL : FORMAT_OPTIONS_EMPTY;
        this._setFormatSelectOptions(formatSelect, allowedFormats);
        controls.push(formatSelect);

        // Set the initial format, and update the settings when it changes.
        formatSelect.value = settings.format;
        formatSelect.addEventListener('change', function(event) {
            settings.format = formatSelect.value;
        });

        let fileLabel = document.createElement('span');
        controls.push(fileLabel);
        if (path != null) {
            fileLabel.textContent = path;
        }

        this.controlsElement.replaceChildren(...controls);
    }

    // Set the format options in the controls area.
    // If no container is supplied, the default one will be queried for.
    // If no formats are supplied, the full formats will be used.
    // Formats that don't have runtime support will be removed.
    _setFormatSelectOptions(container = undefined, formatInfos = FORMAT_OPTIONS_FULL) {
        if (container == null) {
            container = this.controlsElement.querySelector('select');
        }

        formatInfos = structuredClone(formatInfos);

        if (!this.runtime.latexAvailable && Object.hasOwn(formatInfos, 'pdf')) {
            delete formatInfos['pdf'];
        }

        let formats = Object.keys(formatInfos);
        formats.sort(function(a, b) {
            if (a === SOURCE_FORMAT) {
                return -1;
            }

            if (b === SOURCE_FORMAT) {
                return 1;
            }

            return edq.util.strings.caseInsensitiveStringCompare(formatInfos[a], formatInfos[b]);
        });

        let options = [];
        for (const format of formats) {
            let option = document.createElement('option');
            option.value = format;
            option.textContent = formatInfos[format];

            options.push(option);
        }

        container.replaceChildren(...options);
    }

    _initLayout() {
        let self = this;

        let emptyConfig = {
            settings: {
                showPopoutIcon: false,
                showMaximiseIcon: false,
                showCloseIcon: false,
            },
            content: [
                {
                    type: 'row',
                    content:[],
                }
            ]
        };

        let layout = new GoldenLayout(emptyConfig, this.layoutElement);

        layout.registerComponent('tab', function(component, params) {
            self._createTab(component, params);
        });

        // Explicitly handle resizes, so ACE can have explicit dimensions.
        const observer = new ResizeObserver(function(entries) {
            let height = entries[0].contentRect.height;
            let width = entries[0].contentRect.width;
            layout.updateSize(width, height);
        });
        observer.observe(this.layoutElement);

        layout.init();

        return layout
    }

    _createTab(component, params) {
        let self = this;

        let container = component.getElement()[0];

        let path = params.path;
        let format = params.format;

        container.appendChild(this._renderFile(path, format, params.data));

        // Set this tab active when the header is clicked.
        component.on('tab', function(tab) {
            tab.element[0].addEventListener('click', function(event) {
                self._selectTab(path, format);
            });
        });

        this._setActiveTab(path, format, component);

        // Keep track of when the tab is closed.
        component.on('destroy', function() {
            self._editorTabClosed(path, format);
        });

        this._selectTab(path, format);
    }

    // Create an element that renders a file to an element (to be put inside a tab).
    _renderFile(path, format, data) {
        let self = this;

        let mime = this._guessMIME(path, format, data);
        let mimePrefix = mime.split('/')[0];
        let classMime = mime.replace('/', '_');

        let container = document.createElement('div');
        container.classList.add('file');
        container.dataset.path = path;
        container.dataset.mime = mime;
        container.dataset.mimePrefix = mimePrefix;
        container.dataset.extension = edq.util.paths.ext(path);

        // Keep track of when the tab was clicked to see which tab has use of the controls.
        container.addEventListener('click', function(event) {
            self._selectTab(path, format);
        });

        let child = document.createElement('p');
        child.textContent = `Unsupported document type (${mime}): '${path}'.`;

        if (format === FORMAT_TEX_PDF) {
            child = this._renderTexPDFView(path, format, mime, atob(data['tex']), data['pdf']);
        } else if (MIME_PREFIX_CODE.includes(mimePrefix) || MIME_CODE.includes(mime)) {
            child = this._renderCodeEditor(path, format, mime, atob(data));
        } else if (MIME_PREFIX_IMG.includes(mimePrefix) || MIME_IMG.includes(mime)) {
            child = document.createElement('img');
            child.src = `data:${mime};base64,${data}`;
        } else if (MIME_PREFIX_OBJECT.includes(mimePrefix) || MIME_OBJECT.includes(mime)) {
            child = document.createElement('object');
            child.type = mime;
            child.data = `data:${mime};base64,${data}`;
        }

        container.replaceChildren(child);
        return container;
    }

    _renderTexPDFView(path, format, mime, texText, pdfB64) {
        let container = this._renderCodeEditor(path, format, mime, texText);

        if (pdfB64 != null) {
            let pdfView = document.createElement('object');
            pdfView.type = 'application/pdf';
            pdfView.data = `data:application/pdf;base64,${pdfB64}`;

            container = this._createViewSwitcher(pdfView, 'View PDF', container, 'View LaTeX');
        }

        return container;
    }

    _renderCodeEditor(path, format, mime, text) {
        let extension = edq.util.paths.ext(path);

        let container = document.createElement('div');
        container.classList.add('code-editor');
        container.textContent = text;

        let readonly = (format !== SOURCE_FORMAT);
        if (readonly) {
            container.classList.add('readonly');
        }

        let mode = EXTENSION_TO_ACE_MODE[extension] ?? DEFAULT_ACE_MODE;

        let editor = ace.edit(container);

        editor.setOptions({
            // Session options.
            'newLineMode': 'unix',
            'useWorker': false,
            'useSoftTabs': true,
            'tabSize': 4,
            'mode': `ace/mode/${mode}`,

            // Render options.
            'showPrintMargin': false,

            // Editor options.
            'highlightActiveLine': false,
            'highlightSelectedWord': false,
            'readOnly': readonly,
        });

        // Attach a function to make theme switching easy.
        container.qcgSetBightMode = function(isLightMode) {
            let theme = 'ace/theme/github_dark';
            if (isLightMode) {
                theme = 'ace/theme/github';
            }

            editor.setOptions({
                'theme': theme,
            });
        };

        // Set current brightness-based theme.
        container.qcgSetBightMode(edq.util.brightness.isLightmode());

        // Update the color scheme with the global settings.
        edq.util.brightness.addBightmodeCallback(function(isLight) {
            if (container != null) {
                container.qcgSetBightMode(isLight);
            }
        });

        // Use the class and path to get the correct element that we will put this function on.
        container.classList.add('qcg-content-source');
        container.dataset.path = path;

        container.qcgGetFileContents = function() {
            return editor.getValue();
        };

        container.qcgSetFileContents = function(text) {
            return editor.setValue(text);
        };

        return this._maybeCreateViewSwitcher(editor, container, path, format, mime, text);
    }

    // Check if the element (presumably a code editor for the given text) should be wrapped in a view switcher.
    // If the content should be wrapped, return the new switcher as an element.
    // Otherwise, return the passed in element.
    _maybeCreateViewSwitcher(editor, container, path, format, mime, text) {
        if (mime === 'text/html') {
            container = this._createViewSwitcher(this._createRenderedHTMLView(text), 'View Rendered HTML', container, 'View Source HTML');
        } else if (mime === 'text/markdown') {
            container = this._createViewSwitcher(this._createRenderedMarkdownView(text), 'View Rendered Markdown', container, 'View Source Markdown');
        } else if ((mime === 'application/json') && (qclib.sniffObjectType(text) != null)) {    
            container = this._createJSONCodeSwitcher(editor, container);
        }

        return container;
    }

    // Create a view switcher for a JSON document.
    // The canonnical JSON (that will be saved) will be held in a common location that can be updated by either side.
    _createJSONCodeSwitcher(editor, textEditorContainer) {
        let commonJSONText = textEditorContainer.qcgGetFileContents();

        let getText = function() {
            return commonJSONText;
        };

        // Attach a status bar to the raw JSON editor.
        let statusBar = document.createElement('div');
        statusBar.classList.add('status-bar');

        let newTextEditorContainer = document.createElement('div');
        newTextEditorContainer.classList.add('json-raw-editor');
        newTextEditorContainer.replaceChildren(statusBar, textEditorContainer);

        let formEditor = undefined;

        let setText = function(text, source = undefined) {
            // Don't do anything on no update.
            if (text === commonJSONText) {
                return;
            }

            commonJSONText = text;

            // Set the text in the unused view.
            if (source === 'raw') {
                formEditor.setFormData(text);
            } else if (source === 'form') {
                editor.setValue(text, -1);
            }
        };

        editor.getSession().on('change', function() {
            let newText = editor.getValue();
            if (newText.length === 0) {
                // The editor will send two updates, one to clear (with an empty string) and one to update with full text.
                return;
            }

            try {
                JSON.parse(newText);

                statusBar.textContent = 'JSON is valid.';
                statusBar.classList.remove('theme-error');
            } catch (error) {
                if (!(error instanceof SyntaxError)) {
                    throw error;
                }

                statusBar.textContent = `JSON is invalid: ${error.message}`;
                statusBar.classList.add('theme-error');
            }

            setText(newText, 'raw');
        });

        editor.setValue(commonJSONText, -1);

        formEditor = qclib.createFormEditor(getText, (text) => (setText(text, 'form')));

        let switcherContainer = this._createViewSwitcher(formEditor, 'Edit as Form', newTextEditorContainer, 'Edit as JSON');

        switcherContainer.qcgGetFileContents = getText;
        switcherContainer.qcgSetFileContents = setText;

        return switcherContainer;
    }

    // Create a container that switches between two containers via a button.
    _createViewSwitcher(container1, label1, container2, label2) {
        let parent = document.createElement('div');
        parent.classList.add('view-switcher');

        let controls = document.createElement('div');
        controls.classList.add('controls');

        let switchButton = document.createElement('button');
        controls.replaceChildren(switchButton);

        let activeIndex = undefined;

        let viewArea = document.createElement('div');
        viewArea.classList.add('view');
        viewArea.replaceChildren(container1, container2);

        let switchView = function(event) {
            activeIndex = (activeIndex + 1) % 2;

            let activeContainer = container1;
            let inactiveContainer = container2;
            let activeLabel = label2;

            if (activeIndex === 1) {
                activeContainer = container2;
                inactiveContainer = container1;
                activeLabel = label1;
            }

            activeContainer.classList.remove('hidden');
            inactiveContainer.classList.add('hidden');
            switchButton.textContent = `${activeLabel}`;
        };

        // Start with the first container.
        activeIndex = 1;
        switchView();

        switchButton.addEventListener('click', switchView);

        parent.replaceChildren(controls, viewArea);
        return parent;
    }

    // Make an element that shows HTML as a rendered document.
    _createRenderedHTMLView(text) {
        let renderedContainer = document.createElement('iframe');
        renderedContainer.classList.add('rendered', 'rendered-html');
        renderedContainer.sandbox = '';
        renderedContainer.srcdoc = text;

        return renderedContainer;
    }

    // Make an element that shows Markdown as a rendered document.
    _createRenderedMarkdownView(text) {
        let renderedContainer = document.createElement('div');
        renderedContainer.classList.add('rendered', 'rendered-markdown');

        renderedContainer.innerHTML = marked.parse(text);

        for (const img of renderedContainer.querySelectorAll('img')) {
            // Check the raw image source to see if it is a local path.
            let source = img.getAttribute('src');

            // Ignore HTTP sources.
            if (source.startsWith('http')) {
                continue;
            }

            // Translate QCG static paths.
            if (source.startsWith('/qcg/static')) {
                img.src = source.replace('/qcg', '');
                continue;
            }

            // This is a local image, rewrite the source to use a special endpoint.
            let params = new URLSearchParams({
                // Pull the basename out of the (non-raw) source.
                'filename': edq.util.paths.basename(URL.parse(img.src).pathname),
            });

            img.src = `/findfile?${params.toString()}`;
        }

        return renderedContainer;
    }

    _openTab(path, data, format) {
        let id = `${format}__${path}`;

        let title = edq.util.paths.basename(path);
        if (!NON_OUTPUT_FORMATS.includes(format)) {
            title += ` (${FORMAT_OPTIONS_FULL[format]})`;
        }

        let readonly = (format !== SOURCE_FORMAT);
        if (readonly) {
            title += ' [Read Only]';
        }

        let itemConfig = {
            type: 'component',
            componentName: 'tab',
            title: title,
            id: id,
            componentState: {
                path: path,
                data: data,
                format: format,
            }
        };

        let existingItem = this.layout.root.getItemsById(id)[0];

        // If an item already exists, replace it.
        // Otherwise, add to root or the first element.
        if (existingItem != null) {
            existingItem.container._contentElement[0].replaceChildren(this._renderFile(path, format, data));
        } else if (this.layout.root.contentItems.length === 0) {
            this.layout.root.addChild(itemConfig);
        } else {
            this.layout.root.contentItems[0].addChild(itemConfig);
        }
    }

    _editorTabClosed(path, format) {
        this._removeActiveTab(path, format);

        if ((this.selectedContext != null) && (this.selectedContext.path === path) && (this.selectedContext.format === format)) {
            this._clearSelectedTab();
        }
    }

    _clearSelectedTab() {
        this.selectedContext = undefined;
        this._initControls();
    }

    _selectTab(path, format) {
        if (path == null) {
            return;
        }

        let tabContext = new TabContext(path, format);
        if (this.selectedContext === tabContext) {
            return;
        }

        this._clearSelectedTab();
        this.selectedContext = tabContext;

        // Check if this file is already open for editing,
        // and switch to it if possible.
        // Note the second part of the guard is to see if this tab is being opened right now.
        let tab = this._getActiveTab(path, format);
        if ((tab != null) && (tab.tab != null)) {
            tab.parent.parent.setActiveContentItem(tab.parent);
        }

        // Enable relevant controls.
        this._initControls();
    }

    // Check if this active file has an editor.
    // If it does, then we will need to save first.
    // If it does not, then we will just resolve the save immediately and move to compiling.
    _save(path) {
        let tab = this._getActiveTab(path, SOURCE_FORMAT);
        if (tab == null) {
            return Promise.resolve(undefined);
        }

        let contentSource = tab.getElement()[0].querySelector(`.qcg-content-source[data-path='${path}']`);
        let text = contentSource.qcgGetFileContents();
        let contentB64 = btoa(text);

        return api.writeFile(path, contentB64);
    }

    // Get an active tab (or undefined) for the given path/format.
    _getActiveTab(path, format) {
        if (!Object.hasOwn(this.activeTabs, path)) {
            return undefined;
        }

        if (!Object.hasOwn(this.activeTabs[path], format)) {
            return undefined;
        }

        return this.activeTabs[path][format];
    }

    _hasActiveTab(path, format) {
        return (this._getActiveTab(path, format) != null);
    }

    // Set an active tab for the given path/format.
    _setActiveTab(path, format, tab) {
        if (!Object.hasOwn(this.activeTabs, path)) {
            this.activeTabs[path] = {};
        }

        this.activeTabs[path][format] = tab;
    }

    // Remove (and return) an active tab for the given path/format.
    // Return undefined if there is no matching active tab.
    _removeActiveTab(path, format) {
        if (!Object.hasOwn(this.activeTabs, path)) {
            return undefined;
        }

        if (!Object.hasOwn(this.activeTabs[path], format)) {
            return undefined;
        }

        let tab = this.activeTabs[path][format];
        delete this.activeTabs[path][format];
        return tab;
    }

    // Guess MIME type first via the format (if not source) and then via the extension.
    // Note that when the format is not source, then we are guessing for the compiled output of the source path.
    _guessMIME(path, format, data) {
        if (NON_OUTPUT_FORMATS.includes(format)) {
            let mime = edq.util.mime.guess_mime_from_ext(edq.util.paths.ext(path), null);
            if (mime != null) {
                return mime;
            }
        }

        if (Object.hasOwn(FORMAT_TO_MIME, format)) {
            return FORMAT_TO_MIME[format];
        }

        // If the data can be decoded to unicode, then just treat it like text.
        try {
            atob(data)
            return 'text/plain';
        } catch {
            // Nothing
        }

        return edq.util.mime.UNOKNWN_MIME;
    }
}

export {
    Editor,
}
