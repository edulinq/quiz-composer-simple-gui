"""
An interface to the quizcomp package.
"""

import http.server
import json
import pathlib
import typing

import edq.util.encoding
import edq.util.json
import edq.util.parse
import quizcomp.converter.convert
import quizcomp.model.base
import quizcomp.model.question
import quizcomp.model.quiz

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
        contents = _compile_quiz(resolved_path, formats)
    elif (quizcomp_type == quizcomp.model.question.Question):
        contents = _compile_question(resolved_path, formats)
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

def _compile_quiz(path: str, formats: typing.List[str]) -> typing.Dict[str, str]:
    """
    Compile a quiz to the given formats.
    Returns: `{<format>: <base64 contents>, ...}`.
    """

    quiz = quizcomp.model.quiz.Quiz.from_path(path)
    variant = quiz.create_variant()  # pylint: disable=no-member

    # TEST - PDF

    contents = {}
    for format in formats:
        text_content = quizcomp.converter.convert.convert_variant(variant, format = quizcomp.model.constants.Format(format))
        contents[format] = edq.util.encoding.to_base64(text_content)

    return contents

def _compile_question(path: str, formats: typing.List[str]) -> typing.Dict[str, str]:
    """
    Compile a question to the given formats.
    Returns: `{<format>: <base64 contents>, ...}`.
    """

    question = quizcomp.model.question.Question.from_path(path)

    # TEST - PDF

    contents = {}
    for format in formats:
        text_content = quizcomp.converter.convert.convert_question(question, format = quizcomp.model.constants.Format(format))
        contents[format] = edq.util.encoding.to_base64(text_content)

    return contents
