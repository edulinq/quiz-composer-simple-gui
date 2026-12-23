# Using the Quiz Composer Simple GUI

Welcome to the Quiz Composer Simple GUI.
This is a simple and local interface to [EduLinq's Quiz Composer](https://github.com/edulinq/quiz-composer).

Work is not auto-saved.

## Sample Quizzes

This document will use sample quizzes from [EduLinq's CSE Cracks course](https://github.com/edulinq/cse-cracks-course/).

To get the course, you can [download a zip of it directly](https://github.com/edulinq/cse-cracks-course/archive/refs/heads/main.zip),
or clone it using [Git](https://en.wikipedia.org/wiki/Git):

```sh
git clone https://github.com/edulinq/cse-cracks-course.git
```

## Layout

On the left side of the page you will see the directory listing.
Here you can select files you want to work with.
The top area of the directory listing show you the current directory you are in
(you can click the different parts of the path to jump to that directory).
Below that are the contents of the directory.
You can double-click an item to open it.
The `..` directory refers to the parent of the current directory.

On the right side of the page you will see the editor.
The top bar of the editor is where different file controls and actions will appear.
Below the controls is the editor area.
All files you open will open in the editor area.
You can drag editor tabs around by their named tab (near the top),
and move them into various different configurations.

## Saving and Compiling

You can save/compile with the "Save & Compile" button in the top control area.
Select the format you want to compile to (or leave on "(save only)" if you only want to save).

When possible, we will show you both "rendered" and "source" versions of a compiled artifact.
For example, you may want to see what a quiz looks like when rendered to HTML, and you may also want to see the HTML source code generated for the quiz.
If available, there will be a button at the top of each file to swap between rendered and source version.

## PDFs

To compile PDF files,
see the [Quiz Composer documentation](https://github.com/edulinq/quiz-composer?tab=readme-ov-file#pdf-files).

## Equations in HTML

To output equations in HTML documents (which includes Canvas),
see the [Quiz Composer documentation](https://github.com/edulinq/quiz-composer?tab=readme-ov-file#math-equations-in-html).

## Keyboard Shortcuts

| Key             | Action |
|-----------------|--------|
| `control` + `s` | Save and Compile. This is the same as clicking the "Save & Compile" button. |

## Known Issues

### PDF Focus

How PDFs are rendered is largely handled by your browser.
As such, we have less control over how exactly they are displayed and how they interact with the rest of the UI.
You may find some issues when working with PDFs such as not being able to focus the PDF when clicking between editor tabs.
Sometimes clicking multiple times or clicking on the tab's header can help.
