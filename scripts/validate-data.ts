import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validatePortalData } from '../src/lib/schema';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.resolve(__dirname, '../src/data/data.json');

try {
  const rawText = fs.readFileSync(dataPath, 'utf-8');
  const parsed = JSON.parse(rawText);
  const { data, warnings } = validatePortalData(parsed);

  const activeCount = data.items.filter((i) => i.active).length;
  console.log(
    `[validate:data] OK — ${data.tabs.length} 個主分頁，共 ${data.items.length} 筆項目（啟用 ${activeCount} 筆）`,
  );

  if (warnings.length > 0) {
    console.log(
      `[validate:data] 提醒：目前有 ${warnings.length} 個連結仍使用範例佔位網址 (https://example.com/...)，上線前請記得替換。`,
    );
  }
} catch (error) {
  console.error('[validate:data] data.json 驗證失敗：');
  console.error(error);
  process.exit(1);
}
