import * as edq from '/static/vendor/edq/js/edq.min.mjs';

const OBJECT_TYPE_QUESTION = 'quizcomp.model.question.Question';
const OBJECT_TYPE_QUIZ = 'quizcomp.model.quiz.Quiz';

const GUESS_QUESTION_KEYS = new Set([
    'question_type',
    'prompt',
    'answers',
]);

const GUESS_QUIZ_KEYS = new Set([
    'description',
    'assignment_group',
    'course_name',
])

// Create a form-based editor for a Quiz Composer object.
// If the object is not a Quiz Composer object, an exception will be thrown.
function createFormEditor(getTextFunc, setTextFunc) {
    let text = getTextFunc();

    let type = sniffObjectType(text);
    if (type == null) {
        throw new Error('No QuizComposer object type detected.');
    }

    let inputFields = undefined;
    if (type === OBJECT_TYPE_QUESTION) {
        inputFields = makeInputFieldsForQuestion();
    } else if (type === OBJECT_TYPE_QUIZ) {
        inputFields = makeInputFieldsForQuiz();
    } else {
        throw new Error(`Unknown Quiz Composer object type: '${type}'.`);
    }

    let fieldSet = new edq.model.field.FieldSet(inputFields);

    fieldSet.element.addEventListener('change', function() {
        setTextFunc(edq.util.json.pretty(fieldSet.getValues()));
    });

    let container = document.createElement('div');
    container.classList.add('qc-form-editor');

    let errorScreen = document.createElement('div');
    errorScreen.classList.add('error-screen', 'hidden');
    errorScreen.innerHTML = `
        <p>JSON is invalid, cannot use form editor.</p>
        <p>Fix errors in raw JSON editor befor using the form editor.</p>
    `;

    container.replaceChildren(fieldSet.element, errorScreen);

    container.setFormData = function(newText) {
        setFormData(errorScreen, fieldSet, newText);
    };

    setFormData(errorScreen, fieldSet, text);

    return container;
}

function setFormData(errorScreen, fieldSet, text) {
    let data = undefined;
    try {
        data = JSON.parse(text);
    } catch {
        // JSON is invalid.
    }

    if (edq.util.objects.isObject(data)) {
        // TEST - Catch extra values (that don't have fields).
        fieldSet.setValues(data);

        fieldSet.element.classList.remove('hidden');
        errorScreen.classList.add('hidden');
    } else {
        fieldSet.element.classList.add('hidden');
        errorScreen.classList.remove('hidden');
    }
}


// TEST
function makeInputFieldsForQuestion() {
    let baseFields = getCommonBaseFields('question');
    let attributeFields = getCommonAttributeFields('question');
    let hintFields = getCommonHintFields('question');
    let styleFields = getCommonStyleFields('question');

    attributeFields.push(...[
    ]);

    let fields = [];

    fields.push(...baseFields);

    // TEST - Attributes
    fields.push(...attributeFields);

    // TEST - Hints
    fields.push(...hintFields);

    // TEST - Style
    fields.push(...styleFields);

    // Need "extra" area for extra fields we are not matching.

    return fields;
}

function makeInputFieldsForQuiz() {
    let baseFields = getCommonBaseFields('quiz');
    let advancedFields = [];
    let attributeFields = getCommonAttributeFields('quiz');
    let hintFields = getCommonHintFields('quiz');
    let styleFields = getCommonStyleFields('quiz');

    baseFields.push(
        new edq.model.field.TextAreaField({
            name: 'description',
            label: 'Description',
            description: 'The description/prompt for this quiz.',
        }),
        new edq.model.field.TextField({
            name: 'course_name',
            label: 'Course Name',
            description: 'The name for the course giving this quiz.',
        }),
        new edq.model.field.TextField({
            name: 'term_name',
            label: 'Term Name',
            description: 'The name for the academic term this quiz is given during.',
        }),
        new edq.model.field.DateField({
            name: 'date',
            label: 'Quiz Date',
            description: 'The date this quiz will be given.',
        }),
        new edq.model.field.IntegerField({
            name: 'time_limit_mins',
            label: 'Time Limit (Minutes)',
            description: 'The number of minutes allowed for this quiz.',
        }),
        new edq.model.field.TextField({
            name: 'version',
            label: 'Version',
            description: 'The version of this quiz.',
        }),
        new edq.model.field.RadioField({
            name: 'practice',
            label: 'Practice',
            description: 'Whether or not this quiz should be treated as a "practice" quiz.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),
    );

    advancedFields.push(
        new edq.model.field.RadioField({
            name: 'publish',
            label: 'Publish',
            description: 'Whether or not to publish this quiz when uploading.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),
        new edq.model.field.TextField({
            name: 'assignment_group',
            label: 'Assignment Group',
            description: 'The name/identifier for the assignment group this quiz lives in the course LMS (e.g., Canvas).',
        }),
        new edq.model.field.IntegerField({
            name: 'allowed_attempts',
            label: 'Allowed Attempts',
            description: 'The number of attempts students get to complete this quiz.'
        }),
        new edq.model.field.RadioField({
            name: 'show_correct_answers',
            label: 'Show Correct Answers',
            description: 'Whether or not to show student the correct answers in an online setting.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),
        new edq.model.field.RadioField({
            name: 'hide_results',
            label: 'Hide Results',
            description: 'The behavior for showing results to students when multiple attempts are allowed.',
            inline: true,
            choices: {
                'Always Hide': 'always',
                'Never Hide': 'never',
                'Hide Until After Last Attempt': 'until_after_last_attempt',
            },
        }),
        new edq.model.field.RadioField({
            name: 'scoring_policy',
            label: 'Scoring Policy',
            description: 'The scoring behavior when multiple attempts are allowed.',
            inline: true,
            choices: {
                'Keep Highest': 'keep_highest',
                'Keep Latest': 'keep_latest',
            },
        }),
    );

    let fields = baseFields;

    fields.push(new edq.model.field.FieldGrouping(advancedFields, {
        name: 'advanced',
        label: 'Advanced Fields',
        collapse: true,
        startCollapsed: true,
        outputStyle: 'outer',
    }));

    fields.push(new edq.model.field.FieldGrouping(attributeFields, {
        name: 'attributes',
        label: 'Atributes',
        collapse: true,
        startCollapsed: true,
        outputStyle: 'inner',
    }));

    fields.push(new edq.model.field.FieldGrouping(hintFields, {
        name: 'hints',
        label: 'Hints',
        collapse: true,
        startCollapsed: true,
        outputStyle: 'inner',
    }));

    fields.push(new edq.model.field.FieldGrouping(styleFields, {
        name: 'style',
        label: 'Style',
        collapse: true,
        startCollapsed: true,
        outputStyle: 'inner',
    }));

    // TEST - Need "extra" area for extra fields we are not matching.

    return fields;
}

function getCommonBaseFields(label) {
    return [
        new edq.model.field.TextField({
            name: 'name',
            required: true,
            label: 'Name',
            description: `The name for this ${label}.`,
        }),

        new edq.model.field.IntegerField({
            name: 'points',
            label: 'Points',
            description: `The number of points possible for this ${label} (may be empty to compute from other fields).`,
        }),
    ];
}

function getCommonAttributeFields(label) {
    return [
        new edq.model.field.TextField({
            name: 'custom_header',
            label: 'Custom Header',
            description: 'A custom header to replace the standard "Question #" header.',
        }),

        new edq.model.field.RadioField({
            name: 'pick_with_replacement',
            label: 'Pick With Replacemnt',
            description: 'Whether or not questions are chosen with replacement between variants.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),

        new edq.model.field.IntegerField({
            name: 'point_precision',
            label: 'Point (Score) Precision',
            description: 'The number of decimal places to use when displaying points.',
        }),

        new edq.model.field.RadioField({
            name: 'shuffle_answers',
            label: 'Shuffle Answers',
            description: 'Whether or not the answers in a question should be shuffled.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),

        new edq.model.field.RadioField({
            name: 'skip_numbering',
            label: 'Skip Numbering',
            description: 'Whether or not the numbering for questions should be skipped.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),
    ];
}

function getCommonHintFields(label) {
    return [
        new edq.model.field.RadioField({
            name: 'nocenter',
            label: 'Do Not Center',
            description: 'Do not try to center content.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),

        new edq.model.field.RadioField({
            name: 'inline',
            label: 'Inline',
            description: 'Try to render related content on the same line.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),

        new edq.model.field.RadioField({
            name: 'pagebreak_before',
            label: 'Insert Pagebreak Before',
            description: 'Try to insert a pagebreak before this item.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),

        new edq.model.field.RadioField({
            name: 'pagebreak_after',
            label: 'Insert Pagebreak After',
            description: 'Try to insert a pagebreak after this item.',
            inline: true,
            choices: {
                'True': true,
                'False': false,
                'Unspecified': undefined,
            },
            defaultValue: undefined,
        }),
    ];
}

function getCommonStyleFields(label) {
    return [
    ];
}

// Try to determine if the given text (which may represent a JSON object) represents a Quiz Composer object.
// And if it does, try to figure out what type of object it is.
// Will return undefined if we do not believe this is a Quiz Composer object.
function sniffObjectType(text) {
    text = text ?? '';

    if (text.length < 2) {
        return undefined;
    }

    let data = undefined;
    try {
        data = JSON.parse(text);
    } catch {
        return undefined;
    }

    let keys = new Set(Object.keys(data));

    if (!keys.isDisjointFrom(GUESS_QUESTION_KEYS)) {
        return OBJECT_TYPE_QUESTION;
    } else if (!keys.isDisjointFrom(GUESS_QUIZ_KEYS)) {
        return OBJECT_TYPE_QUIZ;
    }

    return undefined;
}

export {
    OBJECT_TYPE_QUESTION,
    OBJECT_TYPE_QUIZ,

    createFormEditor,
    sniffObjectType,
}
