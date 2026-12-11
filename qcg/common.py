import functools
import http
import logging
import re
import typing

import qcg
import qcg.model

API_PREFIX = '/api/v02'
ENCODING = 'utf-8'

_logger = logging.getLogger(__name__)

def build_api_route(endpoint: str, handler_func: qcg.model.HandlerFunction) -> qcg.model.Route:
    """
    Build a route (regex, func) for an API endpoint.
    The func should be a standard handler func and will be wrapped via wrap_api_handler().
    """

    pattern = re.compile(rf'^{API_PREFIX}/{endpoint}$')
    handler_func = wrap_api_handler(handler_func, endpoint)

    return qcg.model.Route(pattern, handler_func)

def wrap_api_handler(handler_func: qcg.model.HandlerFunction, endpoint: str) -> qcg.model.HandlerFunction:
    """
    Wrap a handler func intended for an API endpoint.
    """

    return functools.partial(_call_api_handler, handler_func, endpoint)

def _call_api_handler(
        handler_func: qcg.model.HandlerFunction,
        endpoint: str,
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        **kwargs: typing.Any,
        ) -> typing.Union[qcg.model.HandlerResult, None]:
    result = qcg.model.HandlerResult()
    message = None

    try:
        raw_result = handler_func(handler, path, base_dir, **kwargs)
        if (raw_result is None):
            return None

        result = raw_result
    except Exception as ex:
        _logger.error("Error when handling API endpoint '%s'.", endpoint, exc_info = ex)
        result.status = http.HTTPStatus.INTERNAL_SERVER_ERROR
        message = str(ex)

    wrap_api_response(result, endpoint, message = message)

    # At this point, mark in the header that the full body should be read.
    # Some errors may not have a JSON body, but we have full content that may have a message.
    result.headers['qcg-body'] = 'true'

    return result

def wrap_api_response(
        result: qcg.model.HandlerResult,
        endpoint: str,
        message: typing.Union[str, None] = None,
        success: bool = True,
        ) -> None:
    """
    Wrap all API responses with additional information.
    """

    success = (success and (result.status == http.HTTPStatus.OK))

    # API handler functions can send a message in the payload spot if the code is not OK.
    if ((result.status != http.HTTPStatus.OK) and (isinstance(result.payload, str))):
        if (message is None):
            message = result.payload
        else:
            message += ' ' + result.payload

        result.payload = None

    result.payload = {
        'success': success,
        'message': message,
        'endpoint': endpoint,
        'content': result.payload,
        'server-version': qcg.__version__,
    }
