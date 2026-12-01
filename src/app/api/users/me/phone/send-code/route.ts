import { phoneController } from "@/lib/server/container";

export async function POST() {
  return phoneController.sendCode();
}
