import http
import http.server
import re
import typing

class HandlerResult:
    """
    The result of a handler, to be processed and sent back in the HTTP response.
    """

    def __init__(self,
            payload: typing.Union[dict, list, str, bytes, None] = None,
            status: int = http.HTTPStatus.OK,
            headers: typing.Union[typing.Dict[str, str], None] = None,
            **kwargs: typing.Any) -> None:
        self.payload: typing.Union[dict, list, str, bytes, None] = payload
        """
        The HTTP payload to return.

        Payloads can be:
         - dict -- A JSON object (will be encoded to a string).
         - list -- A JSON array (will be encoded to a string).
         - str -- A string to be encoded as qcg.common.ENCODING.
         - bytes -- Raw data to be sent untouched.
         - None -- Nothing will be set.
        """

        self.status: int = status
        """
        The HTTP status to use.
        Defaults to 200/OK.
        """

        if (headers is None):
            headers = {}

        self.headers: typing.Dict[str, str] = headers
        """
        Any additional headers to send.
        """

@typing.runtime_checkable
class HandlerFunction(typing.Protocol):
    """
    Handler funcs are functions for handling the core of an API request.
    Not to be confused with HTTPHandlers (which handle the low-level HTTP work).
    """

    def __call__(self,
            handler: http.server.BaseHTTPRequestHandler,
            path: str,
            base_dir: str,
            **kwargs: typing.Any) -> typing.Union[HandlerResult, None]:
        """
        Handle a call to this endpoint.

        Returning None indicates that everything was handled internally and the server can finalize the connection.
        """

class Route:
    """
    A route that contains a pettern to be matched and a handler to call on matching.
    """

    def __init__(self,
            pattern: typing.Union[re.Pattern, str],
            handler_func: HandlerFunction,
            ) -> None:
        if (isinstance(pattern, str)):
            pattern = re.compile(pattern)

        self.pattern: re.Pattern = pattern
        """
        The pattern to use to decide if this route should be used.
        """

        self.handler_func: HandlerFunction = handler_func
        """
        The function to call when taking this route.
        """
