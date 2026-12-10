import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { validateSession } from '@/lib/auth';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { user } = await validateSession();
  if (user?.role !== 'staff') return NextResponse.json({error:'Unauthorized'}, {status:401});
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({body, request,
      onBeforeGenerateToken: async (pathname) => {
        const match = /^staff\/(image|sample)\/[a-f0-9-]+\.(jpg|jpeg|png|webp|mp3|wav|m4a|pdf)$/i.exec(pathname);
        if (!match) throw new Error('Invalid upload path');
        const ext = match[2].toLowerCase();
        const types: Record<string,string[]> = {jpg:['image/jpeg'],jpeg:['image/jpeg'],png:['image/png'],webp:['image/webp'],mp3:['audio/mpeg'],wav:['audio/wav','audio/x-wav'],m4a:['audio/mp4','audio/x-m4a'],pdf:['application/pdf']};
        const image = ['jpg','jpeg','png','webp'].includes(ext);
        if (match[1] === 'image' && !image) throw new Error('Image required');
        return {allowedContentTypes:types[ext],maximumSizeInBytes:(image?5:ext==='pdf'?10:25)*1024*1024,addRandomSuffix:true};
      },
      onUploadCompleted: async () => {},
    });
    return NextResponse.json(result);
  } catch { return NextResponse.json({error:'Upload not authorized or invalid file'}, {status:400}); }
}
