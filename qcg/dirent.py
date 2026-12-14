"""
API handlers for the `dirent` API.
"""

import enum
import http.server
import mimetypes
import os
import pathlib
import typing

import edq.util.dirent
import edq.util.encoding
import edq.util.serial
import edq.util.parse

import qcg.model

class DirentType(enum.Enum):
    """ A simple enum for the supported dirent types. """

    DIR = 'dir'

    FILE = 'file'

    OTHER = 'other'

class Dirent(edq.util.serial.DictConverter):
    """
    A representation of a dirent understood by the API.
    """

    def __init__(self,
            type: DirentType,
            name: str,
            **kwargs: typing.Any) -> None:
        self.type: DirentType = type
        """
        The type of this dirent (not extension/MIME).
        """

        self.name: str = name
        """
        The base name of this dirent.
        """

def list_dir(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        posix_path: typing.Union[str, None] = None,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    List the contents of a directory.
    """

    posix_path = edq.util.parse.empty_string_or_null(posix_path)
    if (posix_path is None):
        return qcg.model.HandlerResult(
            payload = 'No path (`posix_path`) supplied with listdir request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    resolved_path = str(pathlib.PosixPath(posix_path).absolute())

    dirents = []
    for name in os.listdir(resolved_path):
        dirent_path = os.path.join(resolved_path, name)

        dirent_type = DirentType.OTHER
        if (edq.util.dirent.is_dir(dirent_path)):
            dirent_type = DirentType.DIR
        elif (edq.util.dirent.is_file(dirent_path)):
            dirent_type = DirentType.FILE

        dirents.append(Dirent(type = dirent_type, name = name))

    return qcg.model.HandlerResult(payload = dirents)

def read_file(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        posix_path: typing.Union[str, None] = None,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Read the contents of a file.
    """

    posix_path = edq.util.parse.empty_string_or_null(posix_path)
    if (posix_path is None):
        return qcg.model.HandlerResult(
            payload = 'No path (`posix_path`) supplied with readfile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    resolved_path = str(pathlib.PosixPath(posix_path).absolute())

    payload = edq.util.encoding.to_base64(edq.util.dirent.read_file_bytes(resolved_path))

    return qcg.model.HandlerResult(payload = payload)

def write_file(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        posix_path: typing.Union[str, None] = None,
        contents: typing.Union[str, None] = None,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Write contents to a file.
    """

    posix_path = edq.util.parse.empty_string_or_null(posix_path)
    if (posix_path is None):
        return qcg.model.HandlerResult(
            payload = 'No path (`posix_path`) supplied with readfile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    if (contents is None):
        return qcg.model.HandlerResult(
            payload = 'No file contents (`contents`) supplied with writefile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    resolved_path = str(pathlib.PosixPath(posix_path).absolute())

    edq.util.dirent.write_file_bytes(resolved_path, edq.util.encoding.from_base64(contents))

    return qcg.model.HandlerResult()

def find_file(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        filename: typing.Union[str, None] = None,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Search for and serve a file within the base dir with the given name.
    """

    filename = edq.util.parse.empty_string_or_null(filename)
    if (filename is None):
        return qcg.model.HandlerResult(
            payload = 'No filename supplied with findfile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    found_path = _find_file(filename, base_dir)
    if (found_path is None):
        return qcg.model.HandlerResult(
            payload = f"404 file not found: '{filename}'.",
            status = http.HTTPStatus.NOT_FOUND,
        )

    headers = {}

    mime_info = mimetypes.guess_type(found_path)
    if (mime_info is not None):
        headers['Content-Type'] = str(mime_info[0])

    return qcg.model.HandlerResult(
        payload = edq.util.dirent.read_file_bytes(found_path),
        headers = headers,
    )

def _find_file(name: str, base_dir: str) -> typing.Union[str, None]:
    """
    Find the first file with a given name within the base dir.
    Return None if no matching file is found.
    """

    for (root, _, files) in os.walk(base_dir):
        if (name in files):
            return os.path.join(root, name)

    return None
