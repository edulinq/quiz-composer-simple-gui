# Using the Quiz Composer Simple GUI

Welcome to the Quiz Composer Simple GUI.
This is a simple and local interface to [EduLinq's Quiz Composer](https://github.com/edulinq/quiz-composer).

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
You can drag editor tabs into various different configurations.

## Saving and Compiling

You can save/compile with the "Save & Compile" button in the top control area.
Select the format you want to compile to (or leave on "(save only)" if you only want to save).

When possible, we will show you both "rendered" and "source" versions of a compiled artifact.
For example, you may want to see what a quiz looks like when rendered to HTML, and you may also want to see the HTML source code generated for the quiz.
If available, there will be a button at the top of each file to swap between rendered and source version.

### PDFs

To create PDFs, [pdflatex](https://github.com/edulinq/quiz-composer#pdf-files) needs to be available on your local machine.

### Equations in HTML

To create equations in compiled HTML, [KaTeX](https://github.com/edulinq/quiz-composer#math-equations-in-html) needs to be available on your local machine.
