/** @jest-environment node */
import { beforeAll, expect, test } from "@jest/globals";
import { origin, owner, oddMinuteOwner, session, oddMinuteSession } from "@/lib/studio";
import { POST } from "@/app/api/auth/[...all]/route";

// Keep the runtime Jest global so Next.js hoists the mocks before imports.
declare const jest: typeof import("@jest/globals").jest;
const mockGetSession = jest.fn<() => Promise<unknown>>();
jest.mock("pg", () => ({Pool: jest.fn()}));
beforeAll(() => { process.env.DATABASE_URL = "postgres://mock.neon.tech/test"; });
jest.mock("next/headers", () => ({headers: async () => new Headers()}));
jest.mock("better-auth/plugins", () => ({emailOTP: jest.fn()}));
jest.mock("better-auth", () => ({betterAuth: () => ({
  api: { getSession: mockGetSession },
  handler: async (r: Request) => Response.json(await r.json()),
})}));

test.each<[string, boolean, boolean, boolean]>([
  [owner,true,true,false],
  [oddMinuteOwner,true,false,true],
  [owner,false,false,false],
  [oddMinuteOwner,false,false,false],
  ["someone@example.com",true,false,false],
])("verified workspace boundary for %s verified=%s", async (email, emailVerified, main, odd) => {
  mockGetSession.mockResolvedValue({user:{email,emailVerified}});
  expect(!!(await session())).toBe(main);
  expect(!!(await oddMinuteSession())).toBe(odd);
});

function post(path:string,body:object) {
  return POST(new Request(origin+"/api/auth/"+path, {
    method:"POST",headers:{origin,"content-type":"application/json"},body:JSON.stringify(body),
  }));
}
test("only the two fixed recipients are selectable for both OTP steps",async()=>{
  for (const [params,recipient] of [[{},owner],[{workspace:"odd-minute"},oddMinuteOwner]] as const) {
    const send=await post("email-otp/send-verification-otp",params);
    expect(await send.json()).toEqual({email:recipient,type:"sign-in"});
    const sign=await post("sign-in/email-otp",{...params,otp:"123456"});
    expect(await sign.json()).toEqual({email:recipient,otp:"123456"});
  }
  for (const bad of [{email:owner},{workspace:"arbitrary"},{type:"sign-in"}]) {
    expect((await post("email-otp/send-verification-otp",bad)).status).toBe(403);
    expect((await post("sign-in/email-otp",{...bad,otp:"123456"})).status).toBe(403);
  }
});
