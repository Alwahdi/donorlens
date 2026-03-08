export function openPrintWindow(reportEl: HTMLElement, title: string) {
  const win = window.open('', '_blank', 'width=800,height=1100');
  if (!win) return;

  const styles: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      for (const rule of Array.from(sheet.cssRules)) {
        styles.push(rule.cssText);
      }
    } catch {
      if (sheet.href) styles.push(`@import url("${sheet.href}");`);
    }
  }

  const content = reportEl.cloneNode(true) as HTMLElement;
  content.querySelectorAll('.print-hide').forEach((el) => el.remove());
  content.querySelectorAll('[style]').forEach((el) => {
    const htmlEl = el as HTMLElement;
    htmlEl.style.opacity = '1';
    htmlEl.style.transform = 'none';
  });

  win.document.write(`<!DOCTYPE html>
<html><head><meta charset="utf-8" /><title>${title} — Intelligence Report</title>
<style>${styles.join('\n')}
html,body{margin:0;padding:0;background:white!important;color:black!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}
#campaign-report{max-width:720px;margin:0 auto;padding:32px}
*{animation:none!important;transition:none!important;opacity:1!important;transform:none!important}
[class*="space-y"]>div{page-break-inside:avoid}
@page{margin:0.5in;size:letter}
</style></head><body>${content.outerHTML}</body></html>`);

  win.document.close();
  setTimeout(() => {
    win.print();
    win.onafterprint = () => win.close();
  }, 500);
}
