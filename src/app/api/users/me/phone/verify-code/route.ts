import { phoneController } from "@/lib/server/container";

export async function POST(req: Request) {
  return phoneController.verifyCode(req);
}
