import { guard } from '../../../../lib/auth';
import { database } from '../../../../lib/db';
import { saveCategories } from '../../../../lib/category-store';

export async function PUT(request: Request) {
  const denied = await guard(request);
  if (denied) return denied;
  try {
    const { previous, groups } = await request.json() as { previous: unknown; groups: unknown };
    return Response.json({ groups: await saveCategories(await database(), previous, groups) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : '分類儲存失敗' }, { status: 400 });
  }
}
