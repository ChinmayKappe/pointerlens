// The VS Code extension. The panel does the work; this file connects it to the editor.
const vscode = require('vscode');

let panel = null, target = null, mark, problems;

const known = d => d && ['c', 'cpp', 'python'].includes(d.languageId);
const language = () => vscode.workspace.getConfiguration('pointerlens').get('language');
const editors = () => vscode.window.visibleTextEditors.filter(e => target && e.document.uri.toString() === target.uri.toString());

function send() { if (panel && target) panel.webview.postMessage({ type: 'code', language: target.languageId === 'python' ? 'python' : 'c', source: target.getText() }); }

function show(line) {
  for (const editor of editors()) {
    if (!line || line > editor.document.lineCount) { editor.setDecorations(mark, []); continue; }
    const range = editor.document.lineAt(line - 1).range;
    editor.setDecorations(mark, [range]);
    editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
  }
}

function report({ error, problems: found, warnings }) {
  const range = line => { const l = target.lineAt(Math.min(line, target.lineCount) - 1); return new vscode.Range(l.lineNumber, l.firstNonWhitespaceCharacterIndex, l.lineNumber, l.range.end.character); };
  const make = (line, text, severity) => Object.assign(new vscode.Diagnostic(range(line), text, severity), { source: 'PointerLens' });
  const list = found.filter(p => p.line).map(p => {
    const d = make(p.line, p.text, vscode.DiagnosticSeverity.Warning);
    d.relatedInformation = p.story.filter(e => e.line !== p.line).map(e => new vscode.DiagnosticRelatedInformation(new vscode.Location(target.uri, range(e.line)), e.text));
    return d;
  });
  list.push(...warnings.map(w => make(w.line, w.text, vscode.DiagnosticSeverity.Information)));
  if (error) list.push(make(error.line, error.message, vscode.DiagnosticSeverity.Error));
  problems.clear();
  problems.set(target.uri, list);
}

/** "Use this line" in the panel: one change in the real editor, so Undo takes it back. */
async function use({ source, next }) {
  const text = target.getText();
  if (text.replace(/\r\n/g, '\n') !== source) return;                      // the file changed in the meantime
  const edit = new vscode.WorkspaceEdit();
  edit.replace(target.uri, new vscode.Range(target.positionAt(0), target.positionAt(text.length)), next);
  await vscode.workspace.applyEdit(edit);
}

/** The guide. Off at first: turn on "pointerlens.guide" in Settings. */
const guideProvider = {
  provideCompletionItems(document, position) {
    if (!vscode.workspace.getConfiguration('pointerlens').get('guide')) return null;
    const { guide, setLanguage } = require('./media/guide.js'); setLanguage(language());
    const before = document.getText(new vscode.Range(new vscode.Position(0, 0), position)).replace(/\r\n/g, '\n'), all = document.getText().replace(/\r\n/g, '\n');
    const found = guide(all, before.length, document.languageId === 'python' ? 'python' : 'c');
    return found?.items.map((x, i) => {
      const item = new vscode.CompletionItem({ label: x.show, description: x.note }, { line: vscode.CompletionItemKind.Snippet, function: vscode.CompletionItemKind.Function, name: vscode.CompletionItemKind.Variable, word: vscode.CompletionItemKind.Keyword }[x.kind]);
      item.insertText = new vscode.SnippetString(x.code.replace(/[\\}]|\$(?!0)/g, '\\$&'));
      item.range = new vscode.Range(position.translate(0, found.from - before.length), position);
      item.filterText = found.typed + x.show; item.sortText = `!${String(i).padStart(3, '0')}`;
      return item;
    });
  },
};

async function open(context) {
  const editor = vscode.window.activeTextEditor;
  if (known(editor?.document)) target = editor.document;
  if (panel) { panel.reveal(undefined, true); send(); return; }
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  panel = vscode.window.createWebviewPanel('pointerlens', 'PointerLens', { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [media] });
  panel.onDidDispose(() => { show(null); panel = null; problems.clear(); });
  panel.webview.onDidReceiveMessage(m => {
    if (m.type === 'ready') send();
    else if (target && m.type === 'line') show(m.line);
    else if (target && m.type === 'problems') report(m);
    else if (target && m.type === 'use') use(m);
  });
  const body = new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(media, 'body.html')));
  const uri = f => panel.webview.asWebviewUri(vscode.Uri.joinPath(media, f)), nonce = Array.from({ length: 24 }, () => Math.floor(Math.random() * 36).toString(36)).join('');
  const dark = [vscode.ColorThemeKind.Dark, vscode.ColorThemeKind.HighContrast].includes(vscode.window.activeColorTheme.kind);
  panel.webview.html = `<!DOCTYPE html><html lang="en" data-theme="${dark ? 'dark' : 'light'}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${panel.webview.cspSource} 'unsafe-inline'; font-src data:; script-src 'nonce-${nonce}'"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="${uri('app.css')}"></head><body data-language="${language()}">${body}<script nonce="${nonce}" src="${uri('app.js')}"></script></body></html>`;
}

function activate(context) {
  mark = vscode.window.createTextEditorDecorationType({ isWholeLine: true, backgroundColor: 'rgba(255, 214, 10, 0.28)', overviewRulerColor: 'rgba(255, 214, 10, 0.9)' });
  problems = vscode.languages.createDiagnosticCollection('pointerlens');
  let timer;
  context.subscriptions.push(mark, problems,
    vscode.commands.registerCommand('pointerlens.open', () => open(context)),
    vscode.languages.registerCompletionItemProvider(['c', 'cpp', 'python'], guideProvider, '.', '>', '(', '#'),
    vscode.workspace.onDidChangeTextDocument(e => { if (panel && e.document === target) { clearTimeout(timer); timer = setTimeout(send, 400); } }),
    vscode.window.onDidChangeActiveTextEditor(e => { if (panel && known(e?.document) && e.document !== target) { show(null); target = e.document; send(); } }),
    vscode.window.onDidChangeTextEditorSelection(e => { if (panel && e.kind === vscode.TextEditorSelectionChangeKind.Mouse && e.textEditor.document === target) panel.webview.postMessage({ type: 'line', line: e.selections[0].active.line + 1 }); }),
    vscode.window.onDidChangeActiveColorTheme(() => { if (panel) { panel.dispose(); open(context); } }),
    vscode.workspace.onDidChangeConfiguration(e => { if (e.affectsConfiguration('pointerlens')) panel?.webview.postMessage({ type: 'language', language: language() }); }));
}

module.exports = { activate, deactivate() {} };
