"""
An interface to the quizcomp package.
"""

import glob
import http.server
import json
import os
import pathlib
import typing

import edq.util.dirent
import edq.util.encoding
import edq.util.json
import edq.util.parse
import quizcomp.converter.convert
import quizcomp.external.latex
import quizcomp.model.base
import quizcomp.model.question
import quizcomp.model.quiz
import quizcomp.util.pdf

import qcg.model

GUESS_QUESTION_KEYS: typing.Set[str] = set([
    'question_type',
    'prompt',
    'answers',
])

GUESS_QUIZ_KEYS: typing.Set[str] = set([
    'description',
    'assignment_group',
    'course_name',
])

FORMAT_TEX_PDF: str = 'tex/pdf';
""" A special pseudo-format used to indicate we should ceate TeX and PDF output (if available). """

def compile_file(
        handler: http.server.BaseHTTPRequestHandler,
        path: str,
        base_dir: str,
        posix_path: typing.Union[str, None] = None,
        formats: typing.Union[typing.List[str], None] = None,
        **kwargs: typing.Any) -> typing.Union[qcg.model.HandlerResult, None]:
    """
    Compile a file (whatever it is) into the specified formats.
    """

    posix_path = edq.util.parse.empty_string_or_null(posix_path)
    if (posix_path is None):
        return qcg.model.HandlerResult(
            payload = 'No path (`posix_path`) supplied with readfile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    if ((formats is None) or (len(formats) == 0)):
        return qcg.model.HandlerResult(
            payload = 'No output formats (`formats`) supplied with compile request.',
            status = http.HTTPStatus.BAD_REQUEST,
        )

    resolved_path = str(pathlib.PosixPath(posix_path).absolute())

    quizcomp_type = _guess_type(resolved_path)
    if (quizcomp_type is None):
        return qcg.model.HandlerResult(
            payload = f"Unable to determine QuizCompser object type for path '{resolved_path}'.",
            status = http.HTTPStatus.BAD_REQUEST,
        )

    contents = {}
    if (quizcomp_type == quizcomp.model.quiz.Quiz):
        contents = _compile_quiz_from_path(resolved_path, formats)
    elif (quizcomp_type == quizcomp.model.question.Question):
        contents = _compile_question_from_path(resolved_path, formats)
    else:
        raise ValueError(f"Unsupported QuizComposer type: '{quizcomp_type}'.")

    return qcg.model.HandlerResult(payload = contents)

def _guess_type(path: str) -> typing.Union[typing.Type[quizcomp.model.base.CoreType], None]:
    """
    Try to guess the type represented by a JSON file.
    """

    try:
        data = edq.util.json.load_path(path)
    except json.JSONDecodeError:
        return None

    keys = set(data.keys())

    if (not keys.isdisjoint(GUESS_QUESTION_KEYS)):
        return quizcomp.model.question.Question

    if (not keys.isdisjoint(GUESS_QUIZ_KEYS)):
        return quizcomp.model.quiz.Quiz

    return None

def _compile_quiz_from_path(path: str, formats: typing.List[str]) -> typing.Dict[str, typing.Any]:
    """
    Compile a quiz path to the given formats.
    Returns: `{<format>: <base64 contents>, ...}`.
    """

    quiz = quizcomp.model.quiz.Quiz.from_path(path)
    return _compile_quiz(quiz, formats)

def _compile_question_from_path(path: str, formats: typing.List[str]) -> typing.Dict[str, typing.Any]:
    """
    Compile a question path to the given formats.
    Returns: `{<format>: <base64 contents>, ...}`.
    """

    question = quizcomp.model.question.Question.from_path(path)
    quiz = quizcomp.model.quiz.Variant.get_dummy(question)
    return _compile_quiz(quiz, formats)

def _compile_quiz(quiz: quizcomp.model.quiz.Quiz, formats: typing.List[str]) -> typing.Dict[str, typing.Any]:
    """
    Compile a quiz to the given formats.
    Returns: `{<format>: <base64 contents>, ...}`.
    """

    variant = quiz.create_variant()  # pylint: disable=no-member

    contents: typing.Dict[str, typing.Any] = {}
    for format in formats:
        if (format != FORMAT_TEX_PDF):
            text_content = quizcomp.converter.convert.convert_variant(variant, format = quizcomp.model.constants.Format(format))
            contents[format] = edq.util.encoding.to_base64(text_content)
            continue

        tex_content = quizcomp.converter.convert.convert_variant(variant, format = quizcomp.model.constants.Format.TEX)
        contents[format] = {
            'tex': edq.util.encoding.to_base64(tex_content),
        }

        if (not quizcomp.external.latex.is_available()):
            continue

        pdf_b64 = _make_pdf(variant)
        if (pdf_b64 is not None):
            contents[format]['pdf'] = pdf_b64

    return contents

def _make_pdf(variant: quizcomp.model.quiz.Variant) -> typing.Union[str, None]:
    """
    Compile a quiz variant to a PDF and return the base64 encoded file contents.
    """

    temp_dir = edq.util.dirent.get_temp_dir('qcg-pdf-')
    try:
        quizcomp.util.pdf.make_pdf(variant, temp_dir)

        # Pick the first PDF we find.
        for path in glob.glob(os.path.join(temp_dir, '*.pdf')):
            return edq.util.encoding.to_base64(edq.util.dirent.read_file_bytes(path))
    finally:
        edq.util.dirent.remove(temp_dir)

    return None
