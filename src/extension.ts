import * as vscode from 'vscode';
import { converter } from 'culori';

const toOklch = converter('oklch');

export function activate(context: vscode.ExtensionContext) {
  let convertHexToOklch = vscode.commands.registerCommand('hex-to-oklch.convertHexToOklch', async () => {
    const input = await vscode.window.showInputBox({
      prompt: 'Enter hex color code (e.g., #ff0000 or ff0000)',
      placeHolder: '#ff0000'
    });

    if (input) {
      const oklchColor = convertHexToOklchString(input);
      if (oklchColor) {
        await vscode.env.clipboard.writeText(oklchColor);
        vscode.window.showInformationMessage(`OKLCH: ${oklchColor} (copied to clipboard)`);
      } else {
        vscode.window.showErrorMessage('Invalid hex color code');
      }
    }
  });

  let convertSelectedHexToOklch = vscode.commands.registerCommand('hex-to-oklch.convertSelectedHexToOklch', async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return;
    }

    const selections = editor.selections;
    const replacements: { range: vscode.Range; text: string }[] = [];
    const invalid: vscode.Range[] = [];

    for (const selection of selections) {
      const selectedText = editor.document.getText(selection).trim();
      if (!selectedText) continue;

      const oklchColor = convertHexToOklchString(selectedText);
      if (oklchColor) {
        replacements.push({ range: selection, text: oklchColor });
      } else {
        invalid.push(selection);
      }
    }

    if (invalid.length > 0 && replacements.length === 0) {
      vscode.window.showErrorMessage('Selected text is not a valid hex color code');
      return;
    }

    if (replacements.length > 0) {
      // Replace from end to start so ranges stay valid
      replacements.sort((a, b) => b.range.start.compareTo(a.range.start));
      const applied = await editor.edit(editBuilder => {
        for (const { range, text } of replacements) {
          editBuilder.replace(range, text);
        }
      });
      if (!applied) {
        vscode.window.showErrorMessage('Could not replace selected hex color code');
        return;
      }
      if (invalid.length > 0) {
        vscode.window.showWarningMessage(`${invalid.length} selection(s) skipped (invalid hex)`);
      }
    }
  });
  
  context.subscriptions.push(convertHexToOklch, convertSelectedHexToOklch);
}

function convertHexToOklchString(hexColor: string): string | null {
  try {
    let cleanHex = hexColor.trim();
    
    if (!cleanHex.startsWith('#')) {
      cleanHex = '#' + cleanHex;
    }

    // #rgb | #rrggbb | #rgba | #rrggbbaa
    if (!/^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{4}|[A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/.test(cleanHex)) {
      return null;
    }

    const oklchColor = toOklch(cleanHex);

    if (!oklchColor) {
      return null;
    }

    const { l, c, h, alpha } = oklchColor;
    const lightness = (l * 100).toFixed(2);
    const chroma = c.toFixed(4);
    const hue = h !== undefined && h !== null ? h.toFixed(1) : '0';
    const alphaPct = alpha !== undefined ? (alpha * 100).toFixed(2).replace(/\.00$/, '') : '';
    const alphaPart = alpha !== undefined && alpha < 1 ? ` / ${alphaPct}%` : '';

    return `oklch(${lightness}% ${chroma} ${hue}${alphaPart})`;
  } catch (error) {
    return null;
  }
}

export function deactivate() {}
