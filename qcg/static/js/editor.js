import * as api from './api.js';

import * as edq from '/static/vendor/edq/js/edq.min.mjs';

const SOURCE_FORMAT = '__source__';

const MIME_PREFIX_IMG = ['image'];
const MIME_IMG = [];

const MIME_PREFIX_OBJECT = [];
const MIME_OBJECT = ['application/pdf'];

const MIME_PREFIX_CODE = ['text'];
const MIME_CODE = [
    'application/json',
    'application/x-tex',
];

const DEFAULT_ACE_MODE = 'text';
const EXTENSION_TO_ACE_MODE = {
    '.html': 'html',
    '.json': 'json5',
    '.md': 'markdown',
    '.tex': 'latex',
};

// {format: label, ...}
const FORMAT_OPTIONS_EMPTY = {
    SOURCE_FORMAT: '(save only)',
};

// {format: label, ...}
const FORMAT_OPTIONS_FULL = Object.assign({
    'md': 'Markdown',
    'json': 'JSON',
    'html': 'HTML',
    'canvas': 'Canvas',
    'tex': 'LaTeX',
    'pdf': 'PDF',
}, FORMAT_OPTIONS_EMPTY);

// The required information to identify a tab.
class TabContext {
    path;
    format;

    constructor(path, format = SOURCE_FORMAT) {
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

    // {path: {format: layout component (tab), ...}, ...}.
    activeTabs = undefined;

    // TabContext
    selectedContext = undefined;

    constructor(runtime) {
        this.runtime = runtime;
        this.activeTabs = {};
        this.selectedContext = undefined;

        this._initElements();

        this.layout = this._initLayout();
    }

    saveAndCompile() {
        if (this.selectedContext == null) {
            return;
        }

        let path = this.selectedContext.path;

        let targetFormats = [];

        // Add in any currently selected formats.
        let selectedFormat = this.controlsElement.dataset.selectedFormat;
        if ((selectedFormat != null) && (selectedFormat.length > 0) && (selectedFormat !== SOURCE_FORMAT)) {
            targetFormats.push(selectedFormat);
        }

        // Check all the formats this source file has output open for.
        // We will need to compile them all.
        for (const currentFormat in this.activeTabs[path]) {
            if (currentFormat !== SOURCE_FORMAT) {
                targetFormats.push(currentFormat);
            }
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
                        for (const [format, contentB64] of Object.entries(result)) {
                            self._openTab(path, contentB64, format);
                        }
                    })
                ;
            })
            .catch(function(result) {
                edq.core.log.error(result);
            })
        ;

        // TEST - It would be good to have the element and not need to query. Tab?
        edq.render.loading.withPromise(savePromise, document.querySelector(`.code-editor[data-path='${path}']`));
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

    // Initialize the editor controls for the given context (or this.selectedContext if not specified).
    _initControls(context = undefined) {
        let self = this;

        if (context == null) {
            context = this.selectedContext;
        }

        let path = undefined;
        let format = undefined;

        if (context != null) {
            path = context.path;
            format = context.format;
        }

        let saveButton = document.createElement('button');
        saveButton.textContent = 'Save & Compile';
        saveButton.disabled = (path == null);

        let selectLabel = document.createElement('label');
        selectLabel.textContent = 'Compile as:';

        let formatSelect = document.createElement('select');
        formatSelect.disabled = (format != SOURCE_FORMAT);

        let formats = (format === SOURCE_FORMAT) ? FORMAT_OPTIONS_FULL : FORMAT_OPTIONS_EMPTY;
        this._setFormatSelectOptions(formatSelect, formats);
        this.controlsElement.dataset.selectedFormat = formatSelect.value;

        let fileLabel = document.createElement('span');
        if (path != null) {
            fileLabel.textContent = path;
        }

        // Register handlers.

        saveButton.addEventListener('click', function(event) {
            self.saveAndCompile();
        });

        formatSelect.addEventListener('change', function(event) {
            self.controlsElement.dataset.selectedFormat = formatSelect.value;
        });

        this.controlsElement.replaceChildren(saveButton, selectLabel, formatSelect, fileLabel);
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

        container.appendChild(this._renderFile(path, format, params.contents));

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
    _renderFile(path, format, contentB64) {
        let self = this;

        let mime = edq.util.mime.guess_mime_from_ext(edq.util.paths.ext(path));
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

        if (MIME_PREFIX_CODE.includes(mimePrefix) || MIME_CODE.includes(mime)) {
            child = this._renderCodeEditor(path, format, mime, atob(contentB64));
        } else if (MIME_PREFIX_IMG.includes(mimePrefix) || MIME_IMG.includes(mime)) {
            child = document.createElement('img');
            child.src = `data:${mime};base64,${contentB64}`;
        } else if (MIME_PREFIX_OBJECT.includes(mimePrefix) || MIME_OBJECT.includes(mime)) {
            child = document.createElement('object');
            child.type = mime;
            child.data = `data:${mime};base64,${contentB64}`;
        }

        container.replaceChildren(child);
        return container;
    }

    _renderCodeEditor(path, format, mime, text) {
        let extension = edq.util.paths.ext(path);
        let readonly = (format !== SOURCE_FORMAT);

        let container = document.createElement('div');

        // If this is an HTML file,
        // wrap the editor in a container that can switch between raw and rendered HTML.
        /* TEST
        if (mime === 'text/html') {
            container = wrapHTMLEditor(container, text);
        }
        */

        let mode = EXTENSION_TO_ACE_MODE[extension] ?? DEFAULT_ACE_MODE;

        container.classList.add('code-editor');
        container.textContent = text;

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
            'theme': 'ace/theme/github',

            // Editor options.
            'highlightActiveLine': false,
            'highlightSelectedWord': false,
            'readOnly': readonly,
        });

        // Use the class and path to get the correct element that we will put this function on.
        container.classList.add('qcg-content-source');
        container.dataset.path = path;
        container.qcgGetFileContents = function() {
            return editor.getValue();
        };

        return container;
    }

    _openTab(path, contents, format) {
        let id = `${format}__${path}`;

        let title = edq.util.paths.basename(path);
        if (format !== SOURCE_FORMAT) {
            title += ` (${FORMAT_OPTIONS_FULL[format]})`;
        }

        let itemConfig = {
            type: 'component',
            componentName: 'tab',
            title: title,
            id: id,
            componentState: {
                path: path,
                contents: contents,
                format: format,
            }
        };

        let existingItem = this.layout.root.getItemsById(id)[0];

        // If an item already exists, replace it.
        // Otherwise, add to root or the first element.
        if (existingItem != null) {
            existingItem.parent.replaceChild(existingItem, itemConfig);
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
}

export {
    Editor,
}
