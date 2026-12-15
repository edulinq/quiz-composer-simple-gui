"""
Start a webserver for the Quiz Composer.
"""

import argparse
import logging
import os
import subprocess
import sys
import threading
import time
import typing
import webbrowser

import edq.net.util
import edq.util.dirent
import quizcomp.cli.parser

import qcg.server

_logger = logging.getLogger(__name__)

_server_done: bool = False  # pylint: disable=invalid-name

FALLBACK_BROWSER_COMMANDS: typing.List[str] = [
    'xdg-open',
    '/usr/bin/xdg-open',
    'firefox',
    '/usr/bin/firefox',
    'open',
    '/usr/bin/open',
]

def run_cli(args: argparse.Namespace) -> int:
    """ Run the CLI. """

    if (not edq.util.dirent.is_dir(args.base_dir, follow_symlinks = True)):
        raise ValueError(f"Project directory '{args.base_dir}' does not exist or is not a directory.")

    port = args.port
    if (port is None):
        port = edq.net.util.find_open_port()

    # Open a browser window in the background.
    browser_open_thread = None
    if (not args.no_browser):
        browser_open_thread = threading.Thread(target = _open_browser, args = (f"http://127.0.0.1:{port}", ))
        browser_open_thread.start()

    try:
        qcg.server.run(args.base_dir, port = port)
    except KeyboardInterrupt:
        _logger.info("Server interrupted, stopping.")
    finally:
        _server_done = True

        if (browser_open_thread is not None):
            browser_open_thread.join()

    return 0

def _open_browser(address: str, delay_secs: float = 0.5) -> None:
    """
    Wait a bit and then try to open a web browser.
    """

    # Check the queue for an indication to stop.
    if (_server_done):
        return

    # Wait for the server to initialize.
    time.sleep(delay_secs)

    # Check the queue (again) for an indication to stop.
    if (_server_done):
        return

    env = dict(os.environ)
    env.pop('LD_LIBRARY_PATH', None)

    for command in FALLBACK_BROWSER_COMMANDS:
        _logger.info("Using manual browser launching command: '%s'.", command)
        result = subprocess.run([command, address], shell = False, check = False, env = env)
        if (result.returncode == 0):
            return

    # Ideally, we would use this first.
    # But, because of the library loading issue this command will return true even on an error.
    old_load_path = None
    try:
        old_load_path = os.environ.pop('LD_LIBRARY_PATH', None)
        webbrowser.open(address)
    finally:
        if (old_load_path is not None):
            os.environ['LD_LIBRARY_PATH'] = old_load_path

def main() -> int:
    """ Get a parser, parse the args, and call run. """

    return run_cli(_get_parser().parse_args())

def _get_parser() -> argparse.ArgumentParser:
    """ Get the parser. """

    parser = quizcomp.cli.parser.get_parser(__doc__.strip(), version = qcg.__version__)

    parser.add_argument('base_dir', metavar = 'PROJECT_DIR',
        action = 'store', type = str, nargs = '?', default = '.',
        help = 'The base directory for the quizcomp project the GUI will open (default: %(default)s)')

    parser.add_argument('--port', dest = 'port',
        action = 'store', type = int, default = None,
        help = 'The port to start the server on. Will choose a random port if none is supplied.')

    parser.add_argument('--no-browser', dest = 'no_browser',
        action = 'store_true',
        help = 'Do not try to open a web browser when launching (default: %(default)s)')

    return parser

if (__name__ == '__main__'):
    sys.exit(main())
