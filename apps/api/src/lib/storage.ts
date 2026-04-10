import { LocalFileStorage } from "@tianya-skill/storage";
import { env } from "./env";

export const storage = new LocalFileStorage(env.storageRoot);
