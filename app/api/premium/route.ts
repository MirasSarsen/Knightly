import {premiumAccess} from '@/lib/premium-access';
export const dynamic='force-dynamic';
export async function GET(){const s=await premiumAccess();return Response.json(s,{status:s.unavailable?503:200,headers:{'Cache-Control':'private, no-store'}});}
