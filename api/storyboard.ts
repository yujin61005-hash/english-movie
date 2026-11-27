import { handleStoryboard, type ApiRequest, type ApiResponse } from './_lib/geminiHandlers';

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleStoryboard(req, res);
}
