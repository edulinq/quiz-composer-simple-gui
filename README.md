# Quiz Composer Simple GUI

A simple and self-contained web GUI for the [Quiz Composer](https://github.com/edulinq/quiz-composer).

This README will cover how to install and start the GUI,
for instructions on how to use the GUI,
see the [usage documentation](/qcg/static/docs/usage.md).

Quick Links:

 - [Quick Start for Non-Coders](#quick-start-for-non-coders)
 - [Running the Quiz Composer](#running-the-quiz-composer)
   - [Executable Download](#executable-download)
   - [Python (PyPi) Package](#python-pypi-package)
   - [Download Source](#download-source)
 - [PDF Files](#pdf-files)
 - [Math Equations in HTML](#math-equations-in-html)
 - [Using the Web UI](/qcg/static/docs/usage.md)
 - [Sample Quizzes](https://github.com/eriq-augustine/cse-cracks-course/tree/main/quizzes)

## Quick Start for Non-Coders

The fastest way to run the Quiz Composer is to:

 1) Download an executable from the [Releases Page](https://github.com/edulinq/quiz-composer-simple-gui/releases) that matches your system.
    (For Mac users which a computer built after 2022, you probably want the "arm64" version.)
 2) Double-Click the downloaded executable.
    (You may have to give your computer permission to run this program.)
 3) A web browser and a terminal windows should have opened.
    You can use the Quiz Composer in the browser window.
    If a browser window did not open, you can use the link in the terminal window or try [this link](http://127.0.0.1:30000).
 4) When finished, close the terminal window.

## Running the Quiz Composer

This section covers the three main ways of installing/running this project:
 1) [Executable Download](#executable-download)
 2) [Python (PyPi) Package](#python-pypi-package)
 3) [Download Source](#download-source)

### Executable Download

You can use pre-built executables to use the Quiz Composer without the need to install any additional tools (aside from a web browser).

First, you will need to download an executable from the
[Releases Page](https://github.com/edulinq/quiz-composer-simple-gui/releases) that matches your system.
You can see all the available executables for a version under the "Assets" collapsible section.
Each executable is specific to an operating system (`linux`, `windows`, and `mac`) and architecture (`x86` and `arm64`).
If you are having trouble figuring out which executable to download, here are some tips:

 - Mac
   - If your computer was built after 2022, then you probably want the `macos-arm64` version.
   - Otherwise, you probably want `macos-x86`.
 - Linux
   - Open a terminal and run `uname -a`.

Once you have downloaded your executable, double-click it.
You may have to give your computer permission to run this program.

A web browser and a terminal windows should have opened.
You can use the Quiz Composer in the browser window.
If a browser window did not open,
you can use the link in the terminal window or try [this link](http://127.0.0.1:30000).

When finished, close the terminal window.

### Python (PyPi) Package

This project is available on PyPi as the [edq-quizcomp-simple-gui](https://pypi.org/project/edq-quizcomp-simple-gui/) package.
[Python](https://www.python.org) (version >= 3.9) is required.
Download and install it using whatever Python package manager you like the best.
For example, you can use pip:
```sh
pip3 install edq-quizcomp-simple-gui
```

Once installed, you can run it with:
```sh
python3 -m qcg.cli.server
```

A browser window should have been opened.
If not, follow the link printed in the terminal.

You can stop the server with Ctrl-C.

You can specify a directory you want to use as your base directory as a command-line argument.
For example:
```sh
python3 -m qcg.cli.server ~/code/cse-cracks-course/quizzes
```

Additional options can be seen with the `--help` flag:
```sh
python3 -m qcg.cli.server --help
```

### Download Source

The source code for this project is available in [this repository](https://github.com/edulinq/quiz-composer-simple-gui).

This project requires [Python](https://www.python.org/) >= 3.9.
The project follows fairly standard Python conventions.

Typical setup steps may look like:
```sh
git clone git@github.com:edulinq/quiz-composer-simple-gui.git

cd quiz-composer-simple-gui

# Make / activate virtual environment.

pip3 install -r requirements.txt -r requirements-dev.txt
```

See the [Python (PyPi) Package](#python-pypi-package) section for instructions on running the server.

See [docs/development.md](docs/development.md) for development notes.

## PDF Files

To compile PDF files,
see the [Quiz Composer documentation](https://github.com/edulinq/quiz-composer?tab=readme-ov-file#pdf-files).

## Math Equations in HTML

To output equations in HTML documents (which includes Canvas),
see the [Quiz Composer documentation](https://github.com/edulinq/quiz-composer?tab=readme-ov-file#math-equations-in-html).
