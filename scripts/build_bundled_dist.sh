#!/bin/bash

# Build a bundled executable file for the GUI.

readonly THIS_DIR="$(cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd | xargs realpath)"
readonly ROOT_DIR="${THIS_DIR}/.."

function main() {
    if [[ $# -ne 0 ]]; then
        echo "USAGE: $0"
        exit 1
    fi

    set -e
    set -o pipefail
    trap exit SIGINT

    cd "${ROOT_DIR}"

    pyinstaller \
        --onefile \
        --noconfirm \
        --distpath build/pyinstaller \
        --specpath build/pyinstaller \
        --name quiz-composer \
        --collect-all qcg \
        --collect-all quizcomp \
        --windowed \
        qcg/cli/server.py

    return 0
}

[[ "${BASH_SOURCE[0]}" == "${0}" ]] && main "$@"
