const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

it('keeps PETI mappings across quoted newlines and escapes generated names', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'viastops-'));
  const script = path.join(root, 'scripts', 'generate-viastops.js');
  const csv = path.join(root, 'stops.csv');
  const output = path.join(root, 'src', 'util', 'viastops.ts');
  try {
    fs.mkdirSync(path.dirname(script));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'generate-viastops.js'), script);
    fs.writeFileSync(
      csv,
      '\uFEFFMonitoriteksti FI;Notes;Pysäkkien PETI-tunnus\r\n' +
        'Hanko;"first;\r\n""second""";1, 2\r\n"New\nTown";;3',
    );
    execFileSync(process.execPath, [script, csv]);
    const generated = fs.readFileSync(output, 'utf8');
    expect(generated).toContain("['1', 'Hanko']");
    expect(generated).toContain("['2', 'Hanko']");
    expect(generated).toContain("['3', 'New\\nTown']");
  } finally {
    fs.rmSync(root, { recursive: true });
  }
});
