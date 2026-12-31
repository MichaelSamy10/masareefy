import { getAuth } from "@/lib/auth";
import { REQUIRE_SIGN_IN } from "@/lib/config";

const handler = (request: Request) =>
  REQUIRE_SIGN_IN ? getAuth().handler(request) : new Response(null, { status: 404 });

export { handler as GET, handler as POST };
