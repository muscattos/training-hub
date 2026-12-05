import { probe } from "../probe";
export const preferredRegion = "iad1";
export const dynamic = "force-dynamic";
export const GET = () => probe("iad1");
