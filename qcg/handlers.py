import http
import http.server
import importlib.resources
import mimetypes
import re
import typing

import qcg.model
import qcg.static

def not_found(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """ A general handler for a 404. """

    return qcg.model.HandlerResult(
        payload = f"404 route not found: '{path}'.",
        status = http.HTTPStatus.NOT_FOUND,
    )

def redirect(target: str) -> qcg.model.HandlerFunction:
    """ Create a handler function for redirection (permanent) . """

    def _handler_func(
            handler: http.server.BaseHTTPRequestHandler,
            path: str,
            base_dir: str,
            **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
        return qcg.model.HandlerResult(
            status = http.HTTPStatus.MOVED_PERMANENTLY,
            headers = {
                'Location': target,
            },
        )

    return _handler_func

def rewrite_prefix(prefix: str, target: str) -> qcg.model.HandlerFunction:
    """
    Create a handler function that rewrites a path's prefix and redirect to that.
    """

    def _handler_func(
            handler: http.server.BaseHTTPRequestHandler,
            path: str,
            base_dir: str,
            **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
        path = re.sub(prefix, target, path)
        return qcg.model.HandlerResult(
            status = http.HTTPStatus.MOVED_PERMANENTLY,
            headers = {
                'Location': path,
            },
        )

    return _handler_func

def static(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Handle serving a static (bundled) file.
    """

    # Note that the path is currently a URL path, and therefore separated with slashes.
    parts = path.strip().split('/')

    # Build the static path skipping the '/static' part of the URL path.
    # importlib requires paths to use a '/' path seperator.
    static_path = '/'.join(parts[2:])

    return _serve_file(static_path, f"static path not found: '{path}'.", **kwargs)

def _serve_file(path: str, not_found_message: typing.Union[str, None] = None, **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Serve a file from a path.
    """

    if (not importlib.resources.files(qcg.static).joinpath(path).is_file()):
        if (not_found_message is None):
            not_found_message = f"path not found: '{path}'."
        return qcg.model.HandlerResult(
            payload = f"404 {not_found_message}",
            status = http.HTTPStatus.NOT_FOUND,
        )

    data = importlib.resources.files(qcg.static).joinpath(path).read_bytes()

    code = http.HTTPStatus.OK
    headers = {}

    mime_info = mimetypes.guess_type(path)
    if (mime_info is not None):
        headers['Content-Type'] = str(mime_info[0])

    return qcg.model.HandlerResult(
        payload = data,
        status = code,
        headers = headers,
    )
