import http
import http.server
import logging
import os
import re
import typing
import urllib.parse

import edq.util.dirent
import edq.util.json
import quizcomp
import quizcomp.external.katex
import quizcomp.external.latex

import qcg.common
import qcg.dirent
import qcg.handlers
import qcg.qclib

_logger = logging.getLogger(__name__)

DEFAULT_PORT: int = 12345

class Handler(http.server.BaseHTTPRequestHandler):
    """
    A simple HTTP handler.
    """

    _base_dir: str = '.'
    """
    Where to begin looking for files.
    """

    def log_message(self, format: str, *args: typing.Any) -> None:
        """
        Reduce the logging noise.
        """

    def handle(self) -> None:
        """
        Override handle() to ignore dropped connections.
        """

        try:
            return http.server.BaseHTTPRequestHandler.handle(self)
        except BrokenPipeError:
            _logger.info("Connection closed on the client side.")
            return None

    def do_POST(self) -> None:  # pylint: disable=invalid-name
        """ Handle POST requests. """

        self.handle_request(self._get_post_data)

    def do_GET(self) -> None:  # pylint: disable=invalid-name
        """ Handle GET requests. """

        self.handle_request(self._get_get_data)

    def handle_request(self, data_handler: typing.Callable) -> None:
        """
        Handle generic incoming requests.
        """

        _logger.debug("Serving: %s", self.path)

        result: typing.Union[qcg.model.HandlerResult, None] = None
        try:
            data = data_handler()
            result = self._route(self.path, data)
        except Exception as ex:
            # An error occurred during data handling (routing captures their own errors).
            _logger.debug("Error handling '%s'.", self.path, exc_info = ex)
            result = qcg.model.HandlerResult(
                payload = str(ex),
                status = http.HTTPStatus.BAD_REQUEST,
            )

        if (result is None):
            # All handling was done internally, the response is complete.
            return

        # A standard response structure was returned, continue processing.

        headers: typing.Dict[str, typing.Any] = {}
        payload = result.payload

        if (isinstance(payload, (dict, list))):
            payload = edq.util.json.dumps(payload)
            headers['Content-Type'] = 'application/json'

        if (isinstance(payload, str)):
            payload = payload.encode(qcg.common.ENCODING)

        if (payload is not None):
            headers['Content-Length'] = len(payload)

        headers.update(result.headers)

        self.send_response(result.status)

        for (key, value) in headers.items():
            self.send_header(key, value)
        self.end_headers()

        if (payload is not None):
            self.wfile.write(payload)

    def _route(self, path: str, params: typing.Dict[str, typing.Any]) -> typing.Union[qcg.model.HandlerResult, None]:
        """
        Find the first matching route and call its handler.
        """

        path = path.strip()

        target = qcg.handlers.not_found
        for route in ROUTES:
            if (re.search(route.pattern, path) is not None):
                target = route.handler_func
                break

        try:
            return target(self, path, Handler._base_dir, **params)
        except Exception as ex:
            _logger.error("Error on path '%s', handler '%s'.", path, str(target), exc_info = ex)
            return qcg.model.HandlerResult(
                payload = str(ex),
                status = http.HTTPStatus.INTERNAL_SERVER_ERROR,
            )

    def _get_get_data(self) -> typing.Dict[str, typing.Any]:
        """
        Parse data from a URL (as it would be sent in a GET request).
        """

        path = self.path.strip().rstrip('/')
        url = urllib.parse.urlparse(path)

        raw_params = urllib.parse.parse_qs(url.query)
        params: typing.Dict[str, typing.Any] = {}

        for (key, values) in raw_params.items():
            if ((len(values) == 0) or (values[0] == '')):
                continue

            if (len(values) == 1):
                params[key] = values[0]
            else:
                params[key] = values

        return params

    def _get_post_data(self) -> typing.Dict[str, typing.Any]:
        """
        Parse data from POST content.
        """

        length = int(self.headers['Content-Length'])
        payload = self.rfile.read(length).decode(qcg.common.ENCODING)

        try:
            return edq.util.json.loads(payload)
        except Exception as ex:
            raise ValueError("Payload is not valid json.") from ex

def run(base_dir: str, port: int = DEFAULT_PORT) -> None:
    """
    Run the web server.
    """

    base_dir = os.path.abspath(base_dir)

    if (not edq.util.dirent.is_dir(base_dir, follow_symlinks = True)):
        raise ValueError(f"Project dir does not exist: '{base_dir}'.")

    _logger.info("Starting server on port %d, serving project at '%s'.", port, base_dir)
    _logger.info("If a browser window does not open, you may use the following link:")
    _logger.info("http://127.0.0.1:%d", port)

    Handler._base_dir = base_dir
    server = http.server.ThreadingHTTPServer(('', port), Handler)

    _logger.info("Now listening for requests.")
    server.serve_forever()

def init_client(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    An API endpoint for giving a client any initial data they need.
    """

    return qcg.model.HandlerResult(payload = {
        'quizcompVersion': quizcomp.__version__,
        'quizcompGUIVersion': qcg.__version__,
        'latexAvailable': quizcomp.external.latex.is_available(),
        'katexAvailable': quizcomp.external.katex.is_available(),
        'baseDir': Handler._base_dir,
        'rootDir': edq.util.dirent.get_root(Handler._base_dir),
    })

ROUTES: typing.List[qcg.model.Route] = [
    qcg.model.Route(r'^/$', qcg.handlers.redirect('/static/index.html')),
    qcg.model.Route(r'^/index.html$', qcg.handlers.redirect('/static/index.html')),
    qcg.model.Route(r'^/static$', qcg.handlers.redirect('/static/index.html')),
    qcg.model.Route(r'^/static/$', qcg.handlers.redirect('/static/index.html')),

    qcg.model.Route(r'^/favicon.ico$', qcg.handlers.redirect('/static/favicon.ico')),

    qcg.model.Route(r'^/static/', qcg.handlers.static),
    # TEST - Do we need the rewrite?
    qcg.model.Route(r'^/js/', qcg.handlers.rewrite_prefix('^/js/', '/static/js/')),

    qcg.common.build_api_route('init', init_client),

    qcg.common.build_api_route('dirent/listdir', qcg.dirent.list_dir),
    qcg.common.build_api_route('dirent/readfile', qcg.dirent.read_file),
    qcg.common.build_api_route('dirent/writefile', qcg.dirent.write_file),

    qcg.common.build_api_route('compile/file', qcg.qclib.compile_file),

    # TEST - Replace with directory-based options.
    # qcg.common.build_api_route('project/compile', qcg.project.compile),
    # qcg.common.build_api_route('project/fetch', qcg.project.fetch),
    # qcg.common.build_api_route('project/file/fetch', qcg.project.fetch_file),
    # qcg.common.build_api_route('project/file/save', qcg.project.save_file),
]
