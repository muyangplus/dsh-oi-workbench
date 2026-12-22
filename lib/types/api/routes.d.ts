import type { WebRoute } from '@deepseek-ai/dsh-host-webserver';
import { type WorkbenchService } from './service.js';
/**
 * Whether a `Host` header names an IP address or localhost. A DNS rebinding
 * page always reaches the server under its own domain name.
 * @param host - raw `Host` header.
 */
export declare function isAddressHost(host: string | undefined): boolean;
/**
 * Guard a route on hosts that neither check `Host` nor require a login.
 * @param route - the route to guard.
 * @returns the same route, answering 403 to requests sent to a domain name.
 */
export declare function requireAddressHost(route: WebRoute): WebRoute;
/**
 * Build the panel API routes.
 * @param service - the workbench host service the routes drive.
 * @returns one exact-match route per endpoint.
 */
export declare function createRoutes(service: WorkbenchService): WebRoute[];
