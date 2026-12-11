"""
API handlers for the `dirent` API.
"""

import enum
import http.server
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

def listdir(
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

def readfile(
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
