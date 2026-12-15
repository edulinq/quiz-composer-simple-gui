import * as api from './api.js';

import * as edq from '/static/vendor/edq/js/edq.min.mjs';

class DirListing extends edq.render.dirlisting.DirListing {
    constructor(root, baseDir, clickHandler) {
        super({
            root: root,
            baseDir: baseDir,
            listDirFunc: DirListing.listDirWithAPI,
            readFileFunc: DirListing.readFileWithAPI,
            fileClickHandler: clickHandler,
            cacheDirs: false,
        });
    }

    static listDirWithAPI(path) {
        return api.listDir(path).then(function(rawDirents) {
            return rawDirents.map(function(rawDirent) {
                return new edq.render.dirlisting.Dirent(rawDirent.name, rawDirent.type);
            });
        });
    }

    static readFileWithAPI(path) {
        return api.readFile(path).then(function(contents) {
            return contents;
        });
    }
}

export {
    DirListing
}
