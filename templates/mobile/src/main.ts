/**
 * Stackra file contract:
 * Purpose: the Expo entry point of the stackra/mobile@0 line: loads the global stylesheet and registers the root
 *          component.
 * Boundary: registration only; it declares no screen and no navigator.
 * Runtime: react-native
 * Governing contract: ADR 0439 (decision 1); ADR 0295 (decision 7).
 */
import "./styles/global.css";

import { registerRootComponent } from "expo";

import { App } from "./app";

registerRootComponent(App);
