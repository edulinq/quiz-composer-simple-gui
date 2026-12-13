import * as api from './api.js';
import * as dirlisting from './dirlisting.js';
import * as editorLib from './editor.js';

import * as edq from '/static/vendor/edq/js/edq.min.mjs';

const ROUTES = [
    new edq.core.routing.RegexRoute('', homeHandler),
]

// Information about the current server-side runtime.
class Runtime {
    quizcompVersion = '<unknown>';
    quizcompGUIVersion = '<unknown>';

    latexAvailable = false;
    katexAvailable = false;

    rootDir = '.';
    baseDir = '.';
}

let runtime = new Runtime();

function homeHandler(request) {
    // TEST
}

function setLayoutBrightmodeTheme(isLight) {
    let [activeMode, inactiveMode] = ['darkmode', 'lightmode'];
    if (isLight) {
        [activeMode, inactiveMode] = [inactiveMode, activeMode];
    }

    document.querySelector(`link[rel="stylesheet"].${inactiveMode}`).disabled = true;
    document.querySelector(`link[rel="stylesheet"].${activeMode}`).disabled = false;
}

function initKeyboardShortcuts(editor) {
    document.addEventListener('keydown', function(event) {
        if ((event.code === 'KeyS') && (event.ctrlKey)) {
            // Ctrl+S -- Save
            event.preventDefault();
            editor.saveAndCompile();
        }
    });
}

function main() {
    edq.render.icons.replacePlaceholders();
    edq.util.brightness.initBrightmode();
    edq.util.table.enableSortingAll();
    edq.core.routing.init(ROUTES);

    edq.util.brightness.addBightmodeCallback(setLayoutBrightmodeTheme);
    setLayoutBrightmodeTheme(edq.util.brightness.isLightmode());

    // Initialize this client from the server.
    let initPromise = api.init_client().then(function(response) {
        Object.assign(runtime, response);

        let editor = new editorLib.Editor(runtime);
        initKeyboardShortcuts(editor);

        let openFile = function(dirListing, path, dirent, event) {
            dirListing.readFile(path).then(function(contents) {
                editor.openSourceFile(path, contents);

                // TEST
                // document.querySelector('.page-content').appendChild(edq.render.code.block(atob(contents)));
            });
        };

        let listing = new dirlisting.DirListing(runtime.rootDir, runtime.baseDir, openFile);
        listing.loadDir(runtime.baseDir);

        document.querySelector('.dirlisting-container').replaceChildren(listing.element);
        document.querySelector('.editor-container').replaceChildren(editor.element);
    });
    edq.render.loading.withPromise(initPromise, document.querySelector('.page-content'));
}

document.addEventListener("DOMContentLoaded", main);
