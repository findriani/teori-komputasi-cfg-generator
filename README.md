# CFG Text Generator

Static web app for testing weighted CFG / PCFG grammars in the browser.

This app is a tester for the *Teori Komputasi* (Theory of Computation) assignment:
`Pembangkit Teks dengan CFG`.

## Features

- Edit grammar text directly in the browser
- Load prepared grammar presets
- Upload a local grammar file
- Generate random text from weighted CFG rules
- Copy generated output quickly

## Local test

Run a small local server in this folder:

```powershell
python -m http.server 8000
```

Then open:

`http://localhost:8000`

If `python` does not work, try:

```powershell
py -m http.server 8000
```

## Grammar format

The app uses a simple weighted context-free grammar written as plain text.

Each rule is written on one line:

```text
weight NONTERMINAL production symbols...
```

Example:

```text
1 ROOT S P O .
1 ROOT apakah S P O ?
1 S saya
1 S kucing
1 P makan
1 O nasi
```

Rules with the same nonterminal are chosen randomly according to their weights. A larger weight makes a rule more likely to be selected. Lines starting with `#` are treated as comments and ignored. Blank lines are also ignored. The generator starts from `ROOT` if it exists; otherwise it starts from the first nonterminal found in the grammar.

## Notes

- Do not remove `index.html` from the top level.
- Do not move the preset grammar files into another folder unless you also update the paths in `script.js`.
