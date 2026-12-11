import * as api from './api.js';

import * as edq from '/static/vendor/edq/js/edq.min.mjs';

// TEST
// import * as Render from './render.js'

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

// TEST

const OUTPUT_QUESTION_FORMATS = [
    'html',
    'canvas',
    'json',
    'tex',
];

const OUTPUT_QUIZ_FORMATS = OUTPUT_QUESTION_FORMATS.concat([
    'pdf',
]);

const OUTPUT_EMPTY_OPTION = ['-', ''];

const OUTPUT_OPTIONS = {
    'quiz': [OUTPUT_EMPTY_OPTION].concat(OUTPUT_QUIZ_FORMATS.map((format) => [format, format])),
    'question': [OUTPUT_EMPTY_OPTION].concat(OUTPUT_QUESTION_FORMATS.map((format) => [format, format])),
};

// TEST
let _emptyFormatOptions = `<option value='${OUTPUT_EMPTY_OPTION[1]}'>${OUTPUT_EMPTY_OPTION[0]}</option>`;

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
    layout = undefined;

    // {path: {format: layout component (tab), ...}, ...}.
    activeTabs = undefined;

    // TabContext
    selectedContext = undefined;

    constructor(runtime) {
        this.runtime = runtime;
        this.activeTabs = {};
        this.selectedContext = undefined;

        this.element = this._createElement();
        this.layout = this._initLayout();
    }

    saveAndCompile() {
        if (this.selectedContext == null) {
            return;
        }

        let path = this.selectedContext.path;
        let format = this.selectedContext.format;

        // Check all the formats this source file has output open for.
        // We will need to compile them all.
        let currentFormats = [];
        for (const currentFormat in this.activeTabs[path]) {
            if (currentFormat !== SOURCE_FORMAT) {
                currentFormats.add(currentFormat);
            }
        }

        // Save then compile all open formats.
        let self = this;
        let savePromise = this._save(path)
            .then(function(saveResult) {
                if (currentFormats.length === 0) {
                    return;
                }

                return api.compile(path, Array.from(currentFormats))
                    .then(function(result) {
                        // TEST
                        console.log(result);

                        for (const [currentFormat, data] of Object.entries(result)) {
                            self._open(path, data.content, currentFormat);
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

        this._open(path, contents, SOURCE_FORMAT);
    }

    _createElement() {
        let element = document.createElement('div');
        element.classList.add('editor');

        /* TEST
        // TEST - Create controls initControls() .
        let container = document.querySelector('.editor-controls');
        container.innerHTML = `
            <button class='editor-control editor-control-save-compile' disabled>Save & Compile</button>
            <select class='editor-control editor-control-format' disabled>${_emptyFormatOptions}</select>
            <span class='editor-control editor-control-active-file'></span>
        `;

        // Register handlers.

        container.querySelector('.editor-control-save-compile').addEventListener('click', function(event) {
            saveAndCompile();
        });
        */

        return element;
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

        let layout = new GoldenLayout(emptyConfig, this.element);

        // TEST - Do we need both?
        layout.registerComponent('editor-tab', function(component, params) {
            self._createTab(component, params);
        });

        layout.registerComponent('output-tab', function(component, params) {
            self._createOutputTab(component, params);
        });

        // Explicitly handle resizes, so ACE can have explicit dimensions.
        const observer = new ResizeObserver(function(entries) {
            let height = entries[0].contentRect.height;
            let width = entries[0].contentRect.width;
            layout.updateSize(width, height);
        });
        observer.observe(this.element);

        layout.init();

        return layout
    }

    // Open a tab for compile output.
    _createOutputTab(component, params) {
        // TEST - Attach format.
        _createTab(component, params);

        /* TEST
        let fileInfo = _projectFiles[params.relpath];
        _activeOutputTabs[fileInfo.compileTarget] = _activeOutputTabs[fileInfo.compileTarget] ?? {};
        _activeOutputTabs[fileInfo.compileTarget][fileInfo.format] = params.relpath;

        // Keep track of when the tab is closed.
        component.on('destroy', function() {
            delete _activeOutputTabs[fileInfo.compileTarget][fileInfo.format];
        });
        */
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
            _editorTabClosed(path, format);
        });

        // TEST
        this._selectTab(path, format);
    }

    // Create an element that renders a file to an element (to be put inside a tab).
    _renderFile(path, format, contentB64) {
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
            this._selectTab(path, format);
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

        container.qcg = {
            editor: editor,
        };

        return container;
    }

    // TEST
    // TEST - This will also need to work on a currently open tab.
    // private open(relpath, filename, mime, contentB64, readonly, type) {
    _open(path, contents, format) {
        let tabType = (format === SOURCE_FORMAT) ? 'editor' : 'output';
        let id = `${format}__${path}`;

        let itemConfig = {
            type: 'component',
            componentName: `${tabType}-tab`,
            title: edq.util.paths.basename(path),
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

        if (this.selectedContext === (new TabContext(path, format))) {
            this._clearSelectedTab();
        }
    }

    _clearSelectedTab() {
        this.selectedContext = undefined;

        /* TEST
        let controlLabel = document.querySelector('.editor-controls .selected-path');
        if (controlLabel) {
            controlLabel.remove();
        }

        let controls = document.querySelectorAll('.editor-controls .editor-control');
        for (const control of controls) {
            control.setAttribute('disabled', '');
        }
        document.querySelector('.editor-controls .editor-control-format').innerHTML = _emptyFormatOptions;
        document.querySelector('.editor-controls .editor-control-active-file').innerHTML = '';
        */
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

        /* TEST
        // Get the information for this file.
        let fileInfo = _projectFiles[path];
        if (!fileInfo) {
            edq.core.log.warn(`Unable to find file info for selected tab '${path}'.`);
            return;
        }

        // If this file is readonly, we are done.
        if (!fileInfo.editable) {
            return;
        }

        // Enable relevant controls.

        let compileTarget = fileInfo.compileTarget;
        let compileObjectType = _projectFiles[compileTarget]?.objectType;

        // All editable files can be saved.
        document.querySelector('.editor-controls .editor-control-save-compile').removeAttribute('disabled');

        // If the file can be compiled, then enable the compilable formats.
        let outputOptions = [OUTPUT_EMPTY_OPTION];
        if (compileObjectType in OUTPUT_OPTIONS) {
            outputOptions = OUTPUT_OPTIONS[compileObjectType];
        }

        let lines = []
        for (const [label, value] of outputOptions) {
            // TEST
            // Use runtime.latexAvailable.
            if ((value === 'pdf') && (!_supportedFeatures['pdf'])) {
                continue;
            }

            lines.push(`<option value='${value}'>${label}</option>`);
        }
        document.querySelector('.editor-controls .editor-control-format').innerHTML = lines.join("\n");
        document.querySelector('.editor-controls .editor-control-format').removeAttribute('disabled');

        // Get the proper label for the compile target (quiz, question, etc).
        if (compileTarget) {
            let typeLabel = _projectFiles[compileTarget]?.object_type ?? 'file';
            document.querySelector('.editor-controls .editor-control-active-file').innerHTML = `
                <span class='seletced-label'>Active ${typeLabel}: </span>
                <span class='selected-compile-target'>${compileTarget}</span>
            `;
        }
        */
    }

    // Check if this active file has an editor.
    // If it does, then we will need to save first.
    // If it does not, then we will just resolve the save immediately and move to compiling.
    _save(path) {
        let tab = this._getActiveTab(path, SOURCE_FORMAT);
        if (tab == null) {
            return Promise.resolve(undefined);
        }

        let text = tab.qcg.editor.getValue();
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
