"""
Start a webserver for the Quiz Composer.
"""

import argparse
import multiprocessing
import sys
import time
import webbrowser

import edq.net.util
import edq.util.dirent
import quizcomp.cli.parser

import qcg.server

def run_cli(args: argparse.Namespace) -> int:
    """ Run the CLI. """

    if (not edq.util.dirent.is_dir(args.base_dir, follow_symlinks = True)):
        raise ValueError(f"Project directory '{args.base_dir}' does not exist or is not a directory.")

    # A queue that we will put something in if the server has been stopped.
    server_done_queue: multiprocessing.SimpleQueue = multiprocessing.SimpleQueue()

    port = args.port
    if (port is None):
        port = edq.net.util.find_open_port()

    # Open a browser window in the background.
    browser_open_process = None
    if (not args.no_browser):
        browser_open_process = multiprocessing.Process(target = _open_browser, args = (server_done_queue, f"http://127.0.0.1:{port}"))
        browser_open_process.start()

    try:
        qcg.server.run(args.base_dir, port = port)
    finally:
        server_done_queue.put(True)

        if (browser_open_process is not None):
            browser_open_process.join()

    return 0

def _open_browser(server_done_queue: multiprocessing.Queue, address: str, delay_secs: float = 0.5) -> None:
    """
    Wait a bit and then try to open a web browser.
    """

    # Check the queue for an indication to stop.
    if (not server_done_queue.empty()):
        return

    time.sleep(delay_secs)

    # Check the queue (again) for an indication to stop.
    if (not server_done_queue.empty()):
        return

    webbrowser.open(address)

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
