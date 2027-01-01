import * as fs from 'fs';
import * as path from 'path';

describe('legal pages', () => {
  for (const [page, date] of [['privacy', 'January 1, 2027'], ['terms', 'December 22, 2026']]) {
    it(`${page} lists the support contact and current date`, () => {
      const source = fs.readFileSync(path.join(__dirname, '..', 'app', `${page}.tsx`), 'utf8');
      expect(source).toContain('nerdlinnut@gmail.com');
      expect(source).toContain(`Effective Date: ${date}`);
    });
  }
  it('privacy discloses Discord rich presence permission', () => {
    expect(fs.readFileSync(path.join(__dirname, '..', 'app', 'privacy.tsx'), 'utf8')).toContain('rpc.activities.write');
  });
});
