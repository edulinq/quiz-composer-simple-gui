const API_VERSION = 'v02';

function init_client() {
    return sendRequest('init');
}

function compile(path, formats = []) {
    return sendRequest('compile/file', {
        'posix_path': path,
        'formats': formats,
    });
}

function listDir(path) {
    return sendRequest('dirent/listdir', {
        'posix_path': path,
    });
}

function readFile(path) {
    return sendRequest('dirent/readfile', {
        'posix_path': path,
    });
}

function writeFile(path, contentsB64) {
    return sendRequest('dirent/writefile', {
        'posix_path': path,
        'contents': contentsB64,
    });
}

async function resolveAPIResponse(response) {
    // Check if we should read the full body.
    let readBody = response.headers.get('qcg-body') ?? false;

    if (!response.ok && !readBody) {
        console.error("API returned an error.", response);
        return Promise.reject('QuizComp API returned an error.');
    }

    let body = await response.json();
    if (!body.success) {
        return Promise.reject(`QuizComp API call failed: '${body.message}'.`);
    }

    return Promise.resolve(body.content);
}

async function resolveAPIError(response) {
    console.error("Failed to send API request to QuizComp.");
    console.error(response);

    if (!response.text) {
        return Promise.reject(response);
    }

    let body = await response.text();
    console.error(body);

    return Promise.reject(body);
}

function sendRequest(endpoint, payload = {}) {
    let url = `/api/${API_VERSION}/${endpoint}`;

    let body = JSON.stringify(payload);

    let response = fetch(url, {
        'method': 'POST',
        'body': body,
    });

    return response.then(resolveAPIResponse, resolveAPIError);
}

export {
    API_VERSION,

    init_client,

    compile,

    listDir,
    readFile,
    writeFile,
}
