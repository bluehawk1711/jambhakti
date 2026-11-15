/**
 * Registers mobile-loader.mjs for `node --import ./tests/register.mjs`.
 */
import { register } from "node:module";

register("./mobile-loader.mjs", import.meta.url);
