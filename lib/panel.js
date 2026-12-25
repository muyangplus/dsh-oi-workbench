(function(){var e=(e,t)=>()=>(t||(e((t={exports:{}}).exports,t,t.exports),e=null),t.exports),t=/* @__PURE__ */ e((e=>{
/**
* @license React
* scheduler.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
function t(e,t){var n=e.length;e.push(t);a:for(;0<n;){var r=n-1>>>1,a=e[r];if(0<i(a,t))e[r]=t,e[n]=a,n=r;else break a}}function n(e){return e.length===0?null:e[0]}function r(e){if(e.length===0)return null;var t=e[0],n=e.pop();if(n!==t){e[0]=n;a:for(var r=0,a=e.length,o=a>>>1;r<o;){var s=2*(r+1)-1,c=e[s],l=s+1,u=e[l];if(0>i(c,n))l<a&&0>i(u,c)?(e[r]=u,e[l]=n,r=l):(e[r]=c,e[s]=n,r=s);else if(l<a&&0>i(u,n))e[r]=u,e[l]=n,r=l;else break a}}return t}function i(e,t){var n=e.sortIndex-t.sortIndex;return n===0?e.id-t.id:n}if(e.unstable_now=void 0,typeof performance==`object`&&typeof performance.now==`function`){var a=performance;e.unstable_now=function(){return a.now()}}else{var o=Date,s=o.now();e.unstable_now=function(){return o.now()-s}}var c=[],l=[],u=1,d=null,f=3,p=!1,m=!1,h=!1,g=!1,_=typeof setTimeout==`function`?setTimeout:null,v=typeof clearTimeout==`function`?clearTimeout:null,y=typeof setImmediate<`u`?setImmediate:null;function b(e){for(var i=n(l);i!==null;){if(i.callback===null)r(l);else if(i.startTime<=e)r(l),i.sortIndex=i.expirationTime,t(c,i);else break;i=n(l)}}function x(e){if(h=!1,b(e),!m){if(n(c)!==null)m=!0,S||(S=!0,ee());else{var t=n(l);t!==null&&A(x,t.startTime-e)}}}var S=!1,C=-1,w=5,T=-1;function E(){return g?!0:!(e.unstable_now()-T<w)}function D(){if(g=!1,S){var t=e.unstable_now();T=t;var i=!0;try{a:{m=!1,h&&(h=!1,v(C),C=-1),p=!0;var a=f;try{b:{for(b(t),d=n(c);d!==null&&!(d.expirationTime>t&&E());){var o=d.callback;if(typeof o==`function`){d.callback=null,f=d.priorityLevel;var s=o(d.expirationTime<=t);if(t=e.unstable_now(),typeof s==`function`){d.callback=s,b(t),i=!0;break b}d===n(c)&&r(c),b(t)}else r(c);d=n(c)}if(d!==null)i=!0;else{var u=n(l);u!==null&&A(x,u.startTime-t),i=!1}}break a}finally{d=null,f=a,p=!1}i=void 0}}finally{i?ee():S=!1}}}var ee;if(typeof y==`function`)ee=function(){y(D)};else if(typeof MessageChannel<`u`){var O=new MessageChannel,k=O.port2;O.port1.onmessage=D,ee=function(){k.postMessage(null)}}else ee=function(){_(D,0)};function A(t,n){C=_(function(){t(e.unstable_now())},n)}e.unstable_IdlePriority=5,e.unstable_ImmediatePriority=1,e.unstable_LowPriority=4,e.unstable_NormalPriority=3,e.unstable_Profiling=null,e.unstable_UserBlockingPriority=2,e.unstable_cancelCallback=function(e){e.callback=null},e.unstable_forceFrameRate=function(e){0>e||125<e?console.error(`forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported`):w=0<e?Math.floor(1e3/e):5},e.unstable_getCurrentPriorityLevel=function(){return f},e.unstable_next=function(e){switch(f){case 1:case 2:case 3:var t=3;break;default:t=f}var n=f;f=t;try{return e()}finally{f=n}},e.unstable_requestPaint=function(){g=!0},e.unstable_runWithPriority=function(e,t){switch(e){case 1:case 2:case 3:case 4:case 5:break;default:e=3}var n=f;f=e;try{return t()}finally{f=n}},e.unstable_scheduleCallback=function(r,i,a){var o=e.unstable_now();switch(typeof a==`object`&&a?(a=a.delay,a=typeof a==`number`&&0<a?o+a:o):a=o,r){case 1:var s=-1;break;case 2:s=250;break;case 5:s=1073741823;break;case 4:s=1e4;break;default:s=5e3}return s=a+s,r={id:u++,callback:i,priorityLevel:r,startTime:a,expirationTime:s,sortIndex:-1},a>o?(r.sortIndex=a,t(l,r),n(c)===null&&r===n(l)&&(h?(v(C),C=-1):h=!0,A(x,a-o))):(r.sortIndex=s,t(c,r),m||p||(m=!0,S||(S=!0,ee()))),r},e.unstable_shouldYield=E,e.unstable_wrapCallback=function(e){var t=f;return function(){var n=f;f=t;try{return e.apply(this,arguments)}finally{f=n}}}})),n=/* @__PURE__ */ e(((e,n)=>{n.exports=t()})),r=/* @__PURE__ */ e((e=>{
/**
* @license React
* react.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var t=Symbol.for(`react.transitional.element`),n=Symbol.for(`react.portal`),r=Symbol.for(`react.fragment`),i=Symbol.for(`react.strict_mode`),a=Symbol.for(`react.profiler`),o=Symbol.for(`react.consumer`),s=Symbol.for(`react.context`),c=Symbol.for(`react.forward_ref`),l=Symbol.for(`react.suspense`),u=Symbol.for(`react.memo`),d=Symbol.for(`react.lazy`),f=Symbol.for(`react.activity`),p=Symbol.for(`react.view_transition`),m=Symbol.iterator;function h(e){return typeof e!=`object`||!e?null:(e=m&&e[m]||e[`@@iterator`],typeof e==`function`?e:null)}var g={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},_=Object.assign,v={};function y(e,t,n){this.props=e,this.context=t,this.refs=v,this.updater=n||g}y.prototype.isReactComponent={},y.prototype.setState=function(e,t){if(typeof e!=`object`&&typeof e!=`function`&&e!=null)throw Error(`takes an object of state variables to update or a function which returns an object of state variables.`);this.updater.enqueueSetState(this,e,t,`setState`)},y.prototype.forceUpdate=function(e){this.updater.enqueueForceUpdate(this,e,`forceUpdate`)};function b(){}b.prototype=y.prototype;function x(e,t,n){this.props=e,this.context=t,this.refs=v,this.updater=n||g}var S=x.prototype=new b;S.constructor=x,_(S,y.prototype),S.isPureReactComponent=!0;var C=Array.isArray;function w(){}var T={H:null,A:null,T:null,S:null},E=Object.prototype.hasOwnProperty;function D(e,n,r){var i=r.ref;return{$$typeof:t,type:e,key:n,ref:i===void 0?null:i,props:r}}function ee(e,t){return D(e.type,t,e.props)}function O(e){return typeof e==`object`&&!!e&&e.$$typeof===t}function k(e){var t={"=":`=0`,":":`=2`};return`$`+e.replace(/[=:]/g,function(e){return t[e]})}var A=/\/+/g;function j(e,t){return typeof e==`object`&&e&&e.key!=null?k(``+e.key):t.toString(36)}function te(e){switch(e.status){case`fulfilled`:return e.value;case`rejected`:throw e.reason;default:switch(typeof e.status==`string`?e.then(w,w):(e.status=`pending`,e.then(function(t){e.status===`pending`&&(e.status=`fulfilled`,e.value=t)},function(t){e.status===`pending`&&(e.status=`rejected`,e.reason=t)})),e.status){case`fulfilled`:return e.value;case`rejected`:throw e.reason}}throw e}function ne(e,r,i,a,o){var s=typeof e;(s===`undefined`||s===`boolean`)&&(e=null);var c=!1;if(e===null)c=!0;else switch(s){case`bigint`:case`string`:case`number`:c=!0;break;case`object`:switch(e.$$typeof){case t:case n:c=!0;break;case d:return c=e._init,ne(c(e._payload),r,i,a,o)}}if(c)return o=o(e),c=a===``?`.`+j(e,0):a,C(o)?(i=``,c!=null&&(i=c.replace(A,`$&/`)+`/`),ne(o,r,i,``,function(e){return e})):o!=null&&(O(o)&&(o=ee(o,i+(o.key==null||e&&e.key===o.key?``:(``+o.key).replace(A,`$&/`)+`/`)+c)),r.push(o)),1;c=0;var l=a===``?`.`:a+`:`;if(C(e))for(var u=0;u<e.length;u++)a=e[u],s=l+j(a,u),c+=ne(a,r,i,s,o);else if(u=h(e),typeof u==`function`)for(e=u.call(e),u=0;!(a=e.next()).done;)a=a.value,s=l+j(a,u++),c+=ne(a,r,i,s,o);else if(s===`object`){if(typeof e.then==`function`)return ne(te(e),r,i,a,o);throw r=String(e),Error(`Objects are not valid as a React child (found: `+(r===`[object Object]`?`object with keys {`+Object.keys(e).join(`, `)+`}`:r)+`). If you meant to render a collection of children, use an array instead.`)}return c}function re(e,t,n){if(e==null)return e;var r=[],i=0;return ne(e,r,``,``,function(e){return t.call(n,e,i++)}),r}function M(e){if(e._status===-1){var t=e._result,n=t();n.then(function(t){(e._status===0||e._status===-1)&&(e._status=1,e._result=t,n.status===void 0&&(n.status=`fulfilled`,n.value=t))},function(t){(e._status===0||e._status===-1)&&(e._status=2,e._result=t,n.status===void 0&&(n.status=`rejected`,n.reason=t))}),e._status===-1&&(e._status=0,e._result=n)}if(e._status===1)return e._result.default;throw e._result}var ie=typeof reportError==`function`?reportError:function(e){if(typeof window==`object`&&typeof window.ErrorEvent==`function`){var t=new window.ErrorEvent(`error`,{bubbles:!0,cancelable:!0,message:typeof e==`object`&&e&&typeof e.message==`string`?String(e.message):String(e),error:e});if(!window.dispatchEvent(t))return}else if(typeof process==`object`&&typeof process.emit==`function`){process.emit(`uncaughtException`,e);return}console.error(e)};function ae(e){var t=T.T,n={};n.types=t===null?null:t.types,T.T=n;try{var r=e(),i=T.S;i!==null&&i(n,r),typeof r==`object`&&r&&typeof r.then==`function`&&r.then(w,ie)}catch(e){ie(e)}finally{t!==null&&n.types!==null&&(t.types=n.types),T.T=t}}function oe(e){var t=T.T;if(t!==null){var n=t.types;n===null?t.types=[e]:n.indexOf(e)===-1&&n.push(e)}else ae(oe.bind(null,e))}var se={map:re,forEach:function(e,t,n){re(e,function(){t.apply(this,arguments)},n)},count:function(e){var t=0;return re(e,function(){t++}),t},toArray:function(e){return re(e,function(e){return e})||[]},only:function(e){if(!O(e))throw Error(`React.Children.only expected to receive a single React element child.`);return e}};e.Activity=f,e.Children=se,e.Component=y,e.Fragment=r,e.Profiler=a,e.PureComponent=x,e.StrictMode=i,e.Suspense=l,e.ViewTransition=p,e.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=T,e.__COMPILER_RUNTIME={__proto__:null,c:function(e){return T.H.useMemoCache(e)}},e.addTransitionType=oe,e.cache=function(e){return function(){return e.apply(null,arguments)}},e.cacheSignal=function(){return null},e.cloneElement=function(e,t,n){if(e==null)throw Error(`The argument must be a React element, but you passed `+e+`.`);var r=_({},e.props),i=e.key;if(t!=null)for(a in t.key!==void 0&&(i=``+t.key),t)!E.call(t,a)||a===`key`||a===`__self`||a===`__source`||a===`ref`&&t.ref===void 0||(r[a]=t[a]);var a=arguments.length-2;if(a===1)r.children=n;else if(1<a){for(var o=Array(a),s=0;s<a;s++)o[s]=arguments[s+2];r.children=o}return D(e.type,i,r)},e.createContext=function(e){return e={$$typeof:s,_currentValue:e,_currentValue2:e,_threadCount:0,Provider:null,Consumer:null},e.Provider=e,e.Consumer={$$typeof:o,_context:e},e},e.createElement=function(e,t,n){var r,i={},a=null;if(t!=null)for(r in t.key!==void 0&&(a=``+t.key),t)E.call(t,r)&&r!==`key`&&r!==`__self`&&r!==`__source`&&(i[r]=t[r]);var o=arguments.length-2;if(o===1)i.children=n;else if(1<o){for(var s=Array(o),c=0;c<o;c++)s[c]=arguments[c+2];i.children=s}if(e&&e.defaultProps)for(r in o=e.defaultProps,o)i[r]===void 0&&(i[r]=o[r]);return D(e,a,i)},e.createRef=function(){return{current:null}},e.forwardRef=function(e){return{$$typeof:c,render:e}},e.isValidElement=O,e.lazy=function(e){return{$$typeof:d,_payload:{_status:-1,_result:e},_init:M}},e.memo=function(e,t){return{$$typeof:u,type:e,compare:t===void 0?null:t}},e.startTransition=ae,e.unstable_useCacheRefresh=function(){return T.H.useCacheRefresh()},e.use=function(e){return T.H.use(e)},e.useActionState=function(e,t,n){return T.H.useActionState(e,t,n)},e.useCallback=function(e,t){return T.H.useCallback(e,t)},e.useContext=function(e){return T.H.useContext(e)},e.useDebugValue=function(){},e.useDeferredValue=function(e,t){return T.H.useDeferredValue(e,t)},e.useEffect=function(e,t){return T.H.useEffect(e,t)},e.useEffectEvent=function(e){return T.H.useEffectEvent(e)},e.useId=function(){return T.H.useId()},e.useImperativeHandle=function(e,t,n){return T.H.useImperativeHandle(e,t,n)},e.useInsertionEffect=function(e,t){return T.H.useInsertionEffect(e,t)},e.useLayoutEffect=function(e,t){return T.H.useLayoutEffect(e,t)},e.useMemo=function(e,t){return T.H.useMemo(e,t)},e.useOptimistic=function(e,t){return T.H.useOptimistic(e,t)},e.useReducer=function(e,t,n){return T.H.useReducer(e,t,n)},e.useRef=function(e){return T.H.useRef(e)},e.useState=function(e){return T.H.useState(e)},e.useSyncExternalStore=function(e,t,n){return T.H.useSyncExternalStore(e,t,n)},e.useTransition=function(){return T.H.useTransition()},e.version=`19.3.1`})),i=/* @__PURE__ */ e(((e,t)=>{t.exports=r()})),a=/* @__PURE__ */ e((e=>{
/**
* @license React
* react-dom.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var t=i();function n(e){var t=`https://react.dev/errors/`+e;if(1<arguments.length){t+=`?args[]=`+encodeURIComponent(arguments[1]);for(var n=2;n<arguments.length;n++)t+=`&args[]=`+encodeURIComponent(arguments[n])}return`Minified React error #`+e+`; visit `+t+` for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`}function r(){}var a={d:{f:r,r:function(){throw Error(n(522))},D:r,C:r,L:r,m:r,X:r,S:r,M:r},p:0,findDOMNode:null},o=Symbol.for(`react.portal`),s=Symbol.for(`react.recoverable`),c=Symbol.for(`react.optimistic_key`);function l(e,t,n){var r=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:o,key:r==null?null:r===c?c:``+r,children:e,containerInfo:t,implementation:n}}var u=t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;function d(e,t){if(e===`font`)return``;if(typeof t==`string`)return t===`use-credentials`?t:``}e.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=a,e.browser=function(e){return{$$typeof:s,_reason:e}},e.createPortal=function(e,t){var r=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!t||t.nodeType!==1&&t.nodeType!==9&&t.nodeType!==11)throw Error(n(299));return l(e,t,null,r)},e.flushSync=function(e){var t=u.T,n=a.p;try{if(u.T=null,a.p=2,e)return e()}finally{u.T=t,a.p=n,a.d.f()}},e.preconnect=function(e,t){typeof e==`string`&&(t?(t=t.crossOrigin,t=typeof t==`string`?t===`use-credentials`?t:``:void 0):t=null,a.d.C(e,t))},e.prefetchDNS=function(e){typeof e==`string`&&a.d.D(e)},e.preinit=function(e,t){if(typeof e==`string`&&t&&typeof t.as==`string`){var n=t.as,r=d(n,t.crossOrigin),i=typeof t.integrity==`string`?t.integrity:void 0,o=typeof t.fetchPriority==`string`?t.fetchPriority:void 0;n===`style`?a.d.S(e,typeof t.precedence==`string`?t.precedence:void 0,{crossOrigin:r,integrity:i,fetchPriority:o}):n===`script`&&a.d.X(e,{crossOrigin:r,integrity:i,fetchPriority:o,nonce:typeof t.nonce==`string`?t.nonce:void 0})}},e.preinitModule=function(e,t){if(typeof e==`string`){if(typeof t==`object`&&t){if(t.as==null||t.as===`script`){var n=d(t.as,t.crossOrigin);a.d.M(e,{crossOrigin:n,integrity:typeof t.integrity==`string`?t.integrity:void 0,nonce:typeof t.nonce==`string`?t.nonce:void 0,fetchPriority:typeof t.fetchPriority==`string`?t.fetchPriority:void 0})}}else t??a.d.M(e)}},e.preload=function(e,t){if(typeof e==`string`&&typeof t==`object`&&t&&typeof t.as==`string`){var n=t.as,r=d(n,t.crossOrigin);a.d.L(e,n,{crossOrigin:r,integrity:typeof t.integrity==`string`?t.integrity:void 0,nonce:typeof t.nonce==`string`?t.nonce:void 0,type:typeof t.type==`string`?t.type:void 0,fetchPriority:typeof t.fetchPriority==`string`?t.fetchPriority:void 0,referrerPolicy:typeof t.referrerPolicy==`string`?t.referrerPolicy:void 0,imageSrcSet:typeof t.imageSrcSet==`string`?t.imageSrcSet:void 0,imageSizes:typeof t.imageSizes==`string`?t.imageSizes:void 0,media:typeof t.media==`string`?t.media:void 0})}},e.preloadModule=function(e,t){if(typeof e==`string`){if(t){var n=d(t.as,t.crossOrigin);a.d.m(e,{as:typeof t.as==`string`&&t.as!==`script`?t.as:void 0,crossOrigin:n,integrity:typeof t.integrity==`string`?t.integrity:void 0,nonce:typeof t.nonce==`string`?t.nonce:void 0,fetchPriority:typeof t.fetchPriority==`string`?t.fetchPriority:void 0})}else a.d.m(e)}},e.requestFormReset=function(e){a.d.r(e)},e.unstable_batchedUpdates=function(e,t){return e(t)},e.useFormState=function(e,t,n){return u.H.useFormState(e,t,n)},e.useFormStatus=function(){return u.H.useHostTransitionStatus()},e.version=`19.3.1`})),o=/* @__PURE__ */ e(((e,t)=>{function n(){if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<`u`&&typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE==`function`)try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n)}catch(e){console.error(e)}}n(),t.exports=a()})),s=/* @__PURE__ */ e((e=>{
/**
* @license React
* react-dom-client.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var t=n(),r=i(),a=o();function s(e){var t=`https://react.dev/errors/`+e;if(1<arguments.length){t+=`?args[]=`+encodeURIComponent(arguments[1]);for(var n=2;n<arguments.length;n++)t+=`&args[]=`+encodeURIComponent(arguments[n])}return`Minified React error #`+e+`; visit `+t+` for the full message or use the non-minified dev environment for full errors and additional helpful warnings.`}function c(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function l(e){for(var t=e,n=t;n&&!n.alternate;)t=n,t.flags&4098&&(e=t.return),n=t.return;for(;t.return;)t=t.return;return t.tag===3?e:null}function u(e){if(e.tag===13){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function d(e){if(e.tag===31){var t=e.memoizedState;if(t===null&&(e=e.alternate,e!==null&&(t=e.memoizedState)),t!==null)return t.dehydrated}return null}function f(e){if(l(e)!==e)throw Error(s(188))}function p(e){var t=e.alternate;if(!t){if(t=l(e),t===null)throw Error(s(188));return t===e?e:null}for(var n=e,r=t;;){var i=n.return;if(i===null)break;var a=i.alternate;if(a===null){if(r=i.return,r!==null){n=r;continue}break}if(i.child===a.child){for(a=i.child;a;){if(a===n)return f(i),e;if(a===r)return f(i),t;a=a.sibling}throw Error(s(188))}if(n.return!==r.return)n=i,r=a;else{for(var o=!1,c=i.child;c;){if(c===n){o=!0,n=i,r=a;break}if(c===r){o=!0,r=i,n=a;break}c=c.sibling}if(!o){for(c=a.child;c;){if(c===n){o=!0,n=a,r=i;break}if(c===r){o=!0,r=a,n=i;break}c=c.sibling}if(!o)throw Error(s(189))}}if(n.alternate!==r)throw Error(s(190))}if(n.tag!==3)throw Error(s(188));return n.stateNode.current===n?e:t}function m(e){var t=e.tag;if(t===5||t===26||t===27||t===6)return e;for(e=e.child;e!==null;){if(t=m(e),t!==null)return t;e=e.sibling}return null}function h(e,t,n,r,i,a){for(;e!==null;){if((e.tag===5||e.tag===27||e.tag===6)&&n(e,r,i,a)||(e.tag!==22||e.memoizedState===null)&&(t||e.tag!==5&&e.tag!==27)&&h(e.child,t,n,r,i,a))return!0;e=e.sibling}return!1}function g(e){for(e=e.return;e!==null;){if(e.tag===3||e.tag===5||e.tag===27)return e;e=e.return}return null}function _(e){var t=!1;for(e=e.return;e!==null&&(e.tag===4&&(t=!0),e.tag!==3&&e.tag!==5&&e.tag!==27);)e=e.return;return t}function v(e){var t=[null,null],n=g(e);return n===null||y(t,e,n.child,{foundSelf:!1}),t}function y(e,t,n,r){for(;n!==null;){if(n===t)r.foundSelf=!0;else if(n.tag===5||n.tag===27||n.tag===6){if(r.foundSelf)return e[1]=n,!0;e[0]=n}else if((n.tag!==22||n.memoizedState===null)&&y(e,t,n.child,r))return!0;n=n.sibling}return!1}function b(e){switch(e.tag){case 5:case 27:case 6:return e.stateNode;case 3:return e.stateNode.containerInfo;default:throw Error(s(559))}}var x=null,S=null;function C(e,t,n){return e===n||e===t&&(x=e,!0)}function w(e,t,n){return e===n?(S=e,!1):e===t&&(S!==null&&(x=e),!0)}function T(e){if(e===null)return null;do e=e===null?null:e.return;while(e&&e.tag!==5&&e.tag!==27&&e.tag!==3);return e||null}function E(e,t,n){for(var r=0,i=e;i;i=n(i))r++;i=0;for(var a=t;a;a=n(a))i++;for(;0<r-i;)e=n(e),r--;for(;0<i-r;)t=n(t),i--;for(;r--;){if(e===t||t!==null&&e===t.alternate)return e;e=n(e),t=n(t)}return null}var D=Object.assign,ee=Symbol.for(`react.element`),O=Symbol.for(`react.transitional.element`),k=Symbol.for(`react.portal`),A=Symbol.for(`react.fragment`),j=Symbol.for(`react.strict_mode`),te=Symbol.for(`react.profiler`),ne=Symbol.for(`react.consumer`),re=Symbol.for(`react.context`),M=Symbol.for(`react.forward_ref`),ie=Symbol.for(`react.suspense`),ae=Symbol.for(`react.suspense_list`),oe=Symbol.for(`react.memo`),se=Symbol.for(`react.lazy`),ce=Symbol.for(`react.activity`),le=Symbol.for(`react.legacy_hidden`),ue=Symbol.for(`react.memo_cache_sentinel`),de=Symbol.for(`react.view_transition`),fe=Symbol.for(`react.recoverable`),pe=Symbol.iterator;function me(e){return typeof e!=`object`||!e?null:(e=pe&&e[pe]||e[`@@iterator`],typeof e==`function`?e:null)}var he=Symbol.for(`react.client.reference`);function ge(e){if(e==null)return null;if(typeof e==`function`)return e.$$typeof===he?null:e.displayName||e.name||null;if(typeof e==`string`)return e;switch(e){case A:return`Fragment`;case te:return`Profiler`;case j:return`StrictMode`;case ie:return`Suspense`;case ae:return`SuspenseList`;case ce:return`Activity`;case de:return`ViewTransition`}if(typeof e==`object`)switch(e.$$typeof){case k:return`Portal`;case re:return e.displayName||`Context`;case ne:return(e._context.displayName||`Context`)+`.Consumer`;case M:var t=e.render;return e=e.displayName,e||=(e=t.displayName||t.name||``,e===``?`ForwardRef`:`ForwardRef(`+e+`)`),e;case oe:return t=e.displayName||null,t===null?ge(e.type)||`Memo`:t;case se:t=e._payload,e=e._init;try{return ge(e(t))}catch{}}return null}var _e=Array.isArray,N=r.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,P=a.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,ve={pending:!1,data:null,method:null,action:null},ye=[],F=-1;function be(e){return{current:e}}function xe(e){0>F||(e.current=ye[F],ye[F]=null,F--)}function I(e,t){F++,ye[F]=e.current,e.current=t}var Se=be(null),Ce=be(null),we=be(null),Te=be(null);function Ee(e,t){switch(I(we,t),I(Ce,e),I(Se,null),t.nodeType){case 9:case 11:e=(e=t.documentElement)&&(e=e.namespaceURI)?up(e):0;break;default:if(e=t.tagName,t=t.namespaceURI)t=up(t),e=dp(t,e);else switch(e){case`svg`:e=1;break;case`math`:e=2;break;default:e=0}}xe(Se),I(Se,e)}function De(){xe(Se),xe(Ce),xe(we)}function Oe(e){var t=e.memoizedState;t!==null&&(sh._currentValue=t.memoizedState,I(Te,e)),t=Se.current;var n=dp(t,e.type);t!==n&&(I(Ce,e),I(Se,n))}function ke(e){Ce.current===e&&(xe(Se),xe(Ce)),Te.current===e&&(xe(Te),sh._currentValue=ve)}var Ae,je;function Me(e){if(Ae===void 0)try{throw Error()}catch(e){var t=e.stack.trim().match(/\n( *(at )?)/);Ae=t&&t[1]||``,je=-1<e.stack.indexOf(`
    at`)?` (<anonymous>)`:-1<e.stack.indexOf(`@`)?`@unknown:0:0`:``}return`
`+Ae+e+je}var Ne=!1;function Pe(e,t){if(!e||Ne)return``;Ne=!0;var n=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{var r={DetermineComponentFrameRoot:function(){try{if(t){var n=function(){throw Error()};if(Object.defineProperty(n.prototype,"props",{set:function(){throw Error()}}),typeof Reflect==`object`&&Reflect.construct){try{Reflect.construct(n,[])}catch(e){var r=e}Reflect.construct(e,[],n)}else{try{n.call()}catch(e){r=e}n=!1;try{var i=Object.getOwnPropertyDescriptor(e.prototype,`props`);Object.defineProperty(e.prototype,"props",{configurable:!0,set:function(){throw Error()}}),n=!0,new e}finally{n&&(i===void 0?delete e.prototype.props:Object.defineProperty(e.prototype,"props",i))}}}else{try{throw Error()}catch(e){r=e}(n=e())&&typeof n.catch==`function`&&n.catch(function(){})}}catch(e){if(e&&r&&typeof e.stack==`string`)return[e.stack,r.stack]}return[null,null]}};r.DetermineComponentFrameRoot.displayName=`DetermineComponentFrameRoot`;var i=Object.getOwnPropertyDescriptor(r.DetermineComponentFrameRoot,`name`);i&&i.configurable&&Object.defineProperty(r.DetermineComponentFrameRoot,"name",{value:`DetermineComponentFrameRoot`});var a=r.DetermineComponentFrameRoot(),o=a[0],s=a[1];if(o&&s){var c=o.split(`
`),l=s.split(`
`);for(i=r=0;r<c.length&&!c[r].includes(`DetermineComponentFrameRoot`);)r++;for(;i<l.length&&!l[i].includes(`DetermineComponentFrameRoot`);)i++;if(r===c.length||i===l.length)for(r=c.length-1,i=l.length-1;1<=r&&0<=i&&c[r]!==l[i];)i--;for(;1<=r&&0<=i;r--,i--)if(c[r]!==l[i]){if(r!==1||i!==1)do if(r--,i--,0>i||c[r]!==l[i]){var u=`
`+c[r].replace(` at new `,` at `);return e.displayName&&u.includes(`<anonymous>`)&&(u=u.replace(`<anonymous>`,e.displayName)),u}while(1<=r&&0<=i);break}}}finally{Ne=!1,Error.prepareStackTrace=n}return(n=e?e.displayName||e.name:``)?Me(n):``}function Fe(e,t){switch(e.tag){case 26:case 27:case 5:return Me(e.type);case 16:return Me(`Lazy`);case 13:return e.child!==t&&t!==null?Me(`Suspense Fallback`):Me(`Suspense`);case 19:return Me(`SuspenseList`);case 0:case 15:return Pe(e.type,!1);case 11:return Pe(e.type.render,!1);case 1:return Pe(e.type,!0);case 31:return Me(`Activity`);case 30:return Me(`ViewTransition`);default:return``}}function Ie(e){try{var t=``,n=null;do t+=Fe(e,n),n=e,e=e.return;while(e);return t}catch(e){return`
Error generating stack: `+e.message+`
`+e.stack}}var Le=Object.prototype.hasOwnProperty,Re=t.unstable_scheduleCallback,ze=t.unstable_cancelCallback,Be=t.unstable_shouldYield,Ve=t.unstable_requestPaint,He=t.unstable_now,Ue=t.unstable_getCurrentPriorityLevel,We=t.unstable_ImmediatePriority,Ge=t.unstable_UserBlockingPriority,Ke=t.unstable_NormalPriority,qe=t.unstable_LowPriority,Je=t.unstable_IdlePriority,Ye=t.log,Xe=t.unstable_setDisableYieldValue,Ze=null,Qe=null;function $e(e){if(typeof Ye==`function`&&Xe(e),Qe&&typeof Qe.setStrictMode==`function`)try{Qe.setStrictMode(Ze,e)}catch{}}var et=Math.clz32?Math.clz32:rt,tt=Math.log,nt=Math.LN2;function rt(e){return e>>>=0,e===0?32:31-(tt(e)/nt|0)|0}var it=256,at=262144,ot=4194304;function st(e){var t=e&42;if(t!==0)return t;switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:return 64;case 128:return 128;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:return e&-e;case 262144:case 524288:case 1048576:case 2097152:return e&3932160;case 4194304:case 8388608:case 16777216:case 33554432:return e&62914560;case 67108864:return 67108864;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 0;default:return e}}function ct(e,t,n){var r=e.pendingLanes;if(r===0)return 0;var i=0,a=e.suspendedLanes,o=e.pingedLanes;e=e.warmLanes;var s=r&134217727;return s===0?(s=r&~a,s===0?o===0?n||(n=r&~e,n!==0&&(i=st(n))):i=st(o):i=st(s)):(r=s&~a,r===0?(o&=s,o===0?n||(n=s&~e,n!==0&&(i=st(n))):i=st(o)):i=st(r)),i===0?0:t!==0&&t!==i&&(t&a)===0&&(a=i&-i,n=t&-t,a>=n||a===32&&n&4194048)?t:i}function lt(e,t){return(e.pendingLanes&~(e.suspendedLanes&~e.pingedLanes)&t)===0}function ut(e,t){t&8&&(t|=t&32);var n=e.entangledLanes;if(n!==0)for(e=e.entanglements,n&=t;0<n;){var r=31-et(n),i=1<<r;t|=e[r],n&=~i}return t}function dt(e,t){switch(e){case 1:case 2:case 4:case 8:case 64:return t+250;case 16:case 32:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return t+5e3;case 4194304:case 8388608:case 16777216:case 33554432:return-1;case 67108864:case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function ft(){var e=ot;return ot<<=1,!(ot&62914560)&&(ot=4194304),e}function pt(e){for(var t=[],n=0;31>n;n++)t.push(e);return t}function mt(e,t){e.pendingLanes|=t,t!==268435456&&(e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0)}function ht(e,t,n,r,i,a){var o=e.pendingLanes;e.pendingLanes=n,e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0,e.expiredLanes&=n,e.entangledLanes&=n,e.errorRecoveryDisabledLanes&=n,e.shellSuspendCounter=0;var s=e.entanglements,c=e.expirationTimes,l=e.hiddenUpdates;for(n=o&~n;0<n;){var u=31-et(n),d=1<<u;s[u]=0,c[u]=-1;var f=l[u];if(f!==null)for(l[u]=null,u=0;u<f.length;u++){var p=f[u];p!==null&&(p.lane&=-536870913)}n&=~d}r!==0&&gt(e,r,0),a!==0&&i===0&&e.tag!==0&&(e.suspendedLanes|=a&~(o&~t))}function gt(e,t,n){e.pendingLanes|=t,e.suspendedLanes&=~t;var r=31-et(t);e.entangledLanes|=t,e.entanglements[r]=e.entanglements[r]|1073741824|n&261930}function _t(e,t){var n=e.entangledLanes|=t;for(e=e.entanglements;n;){var r=31-et(n),i=1<<r;i&t|e[r]&t&&(e[r]|=t),n&=~i}}function vt(e,t){var n=t&-t;return n=n&42?1:yt(n),(n&(e.suspendedLanes|t))===0?n:0}function yt(e){switch(e){case 2:e=1;break;case 8:e=4;break;case 32:e=16;break;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:e=128;break;case 268435456:e=134217728;break;default:e=0}return e}function bt(e){return e&=-e,2<e?8<e?e&134217727?32:268435456:8:2}function xt(){var e=P.p;return e===0?(e=window.event,e===void 0?32:Ch(e.type)):e}function St(e,t){var n=P.p;try{return P.p=e,t()}finally{P.p=n}}var Ct=Math.random().toString(36).slice(2),wt=`__reactFiber$`+Ct,Tt=`__reactProps$`+Ct,Et=`__reactContainer$`+Ct,Dt=`__reactEvents$`+Ct,Ot=`__reactListeners$`+Ct,kt=`__reactHandles$`+Ct,At=`__reactResources$`+Ct,jt=`__reactMarker$`+Ct,Mt=`__reactLoad$`+Ct;function Nt(e){delete e[wt],delete e[Tt],delete e[Ot],delete e[kt]}function Pt(e){var t;if(t=e[wt])return t;for(var n=e.parentNode;n;){if(t=n[Et]||n[wt]){if(n=t.alternate,t.child!==null||n!==null&&n.child!==null)for(e=fm(e);e!==null;){if(n=e[wt])return n;e=fm(e)}return t}e=n,n=e.parentNode}return null}function Ft(e){if(e=e[wt]||e[Et]){var t=e.tag;if(t===5||t===6||t===13||t===31||t===26||t===27||t===3)return e}return null}function It(e){var t=e.tag;if(t===5||t===26||t===27||t===6)return e.stateNode;throw Error(s(33))}function Lt(e){var t=e[At];return t||=e[At]={hoistableStyles:/* @__PURE__ */ new Map,hoistableScripts:/* @__PURE__ */ new Map},t}function Rt(e){e[jt]=!0}function zt(e){e[Mt]=void 0}var Bt=/* @__PURE__ */ new Set,Vt={};function Ht(e,t){Ut(e,t),Ut(e+`Capture`,t)}function Ut(e,t){for(Vt[e]=t,e=0;e<t.length;e++)Bt.add(t[e])}var Wt=RegExp(`^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$`),Gt={},Kt={};function qt(e){return Le.call(Kt,e)?!0:Le.call(Gt,e)?!1:Wt.test(e)?Kt[e]=!0:(Gt[e]=!0,!1)}var L=!1;function Jt(){var e=L;return L=!1,e}function Yt(e,t,n){if(qt(t)){if(n===null)e.removeAttribute(t);else{switch(typeof n){case`undefined`:case`function`:case`symbol`:e.removeAttribute(t);return;case`boolean`:var r=t.toLowerCase().slice(0,5);if(r!==`data-`&&r!==`aria-`){e.removeAttribute(t);return}}e.setAttribute(t,n)}}}function Xt(e,t,n){if(n===null)e.removeAttribute(t);else{switch(typeof n){case`undefined`:case`function`:case`symbol`:case`boolean`:e.removeAttribute(t);return}e.setAttribute(t,n)}}function Zt(e,t,n,r){if(r===null)e.removeAttribute(n);else{switch(typeof r){case`undefined`:case`function`:case`symbol`:case`boolean`:e.removeAttribute(n);return}e.setAttributeNS(t,n,r)}}function Qt(e){switch(typeof e){case`bigint`:case`boolean`:case`number`:case`string`:case`undefined`:return e;case`object`:return e;default:return``}}function $t(e){var t=e.type;return(e=e.nodeName)&&e.toLowerCase()===`input`&&(t===`checkbox`||t===`radio`)}function en(e,t,n){var r=Object.getOwnPropertyDescriptor(e.constructor.prototype,t);if(!e.hasOwnProperty(t)&&r!==void 0&&typeof r.get==`function`&&typeof r.set==`function`){var i=r.get,a=r.set;return Object.defineProperty(e,t,{configurable:!0,get:function(){return i.call(this)},set:function(e){n=``+e,a.call(this,e)}}),Object.defineProperty(e,t,{enumerable:r.enumerable}),{getValue:function(){return n},setValue:function(e){n=``+e},stopTracking:function(){e._valueTracker=null,delete e[t]}}}}function tn(e){if(!e._valueTracker){var t=$t(e)?`checked`:`value`;e._valueTracker=en(e,t,``+e[t])}}function nn(e){if(!e)return!1;var t=e._valueTracker;if(!t)return!0;var n=t.getValue(),r=``;return e&&(r=$t(e)?e.checked?`true`:`false`:e.value),e=r,e!==n&&(t.setValue(e),!0)}var rn=/[\n"\\]/g;function an(e){return e.replace(rn,function(e){return`\\`+e.charCodeAt(0).toString(16)+` `})}function on(e,t,n,r,i,a,o,s){e.name=``,o!=null&&typeof o!=`function`&&typeof o!=`symbol`&&typeof o!=`boolean`?e.type=o:e.removeAttribute(`type`),t==null?o!==`submit`&&o!==`reset`||e.removeAttribute(`value`):o===`number`?(t===0&&e.value===``||e.value!=t)&&(e.value=``+Qt(t)):e.value!==``+Qt(t)&&(e.value=``+Qt(t)),t==null?n==null?r!=null&&e.removeAttribute(`value`):cn(e,Qt(n)):o===`number`&&e.value==t?cn(e,Qt(e.value)):cn(e,Qt(t)),i==null&&a!=null&&(e.defaultChecked=!!a),i!=null&&(e.checked=i&&typeof i!=`function`&&typeof i!=`symbol`),s!=null&&typeof s!=`function`&&typeof s!=`symbol`&&typeof s!=`boolean`?e.name=``+Qt(s):e.removeAttribute(`name`)}function sn(e,t,n,r,i,a,o,s){if(a!=null&&typeof a!=`function`&&typeof a!=`symbol`&&typeof a!=`boolean`&&(e.type=a),t!=null||n!=null){if(!(a!==`submit`&&a!==`reset`||t!=null)){tn(e);return}n=n==null?``:``+Qt(n),t=t==null?n:``+Qt(t),s||t===e.value||(e.value=t),e.defaultValue=t}r??=i,r=typeof r!=`function`&&typeof r!=`symbol`&&!!r,e.checked=s?e.checked:!!r,e.defaultChecked=!!r,o!=null&&typeof o!=`function`&&typeof o!=`symbol`&&typeof o!=`boolean`&&(e.name=o),tn(e)}function cn(e,t){e.defaultValue!==``+t&&(e.defaultValue=``+t)}function ln(e,t,n,r){if(e=e.options,t){t={};for(var i=0;i<n.length;i++)t[`$`+n[i]]=!0;for(n=0;n<e.length;n++)i=t.hasOwnProperty(`$`+e[n].value),e[n].selected!==i&&(e[n].selected=i),i&&r&&(e[n].defaultSelected=!0)}else{for(n=``+Qt(n),t=null,i=0;i<e.length;i++){if(e[i].value===n){e[i].selected=!0,r&&(e[i].defaultSelected=!0);return}t!==null||e[i].disabled||(t=e[i])}t!==null&&(t.selected=!0)}}function un(e,t,n){t!=null&&(t=``+Qt(t),t!==e.value&&(e.value=t),n==null)?e.defaultValue!==t&&(e.defaultValue=t):e.defaultValue=n==null?``:``+Qt(n)}function dn(e,t,n,r){if(t==null){if(r!=null){if(n!=null)throw Error(s(92));if(_e(r)){if(1<r.length)throw Error(s(93));r=r[0]}n=r}n??=``,t=n}n=Qt(t),e.defaultValue=n,r=e.textContent,r===n&&r!==``&&r!==null&&(e.value=r),tn(e)}function fn(e,t){if(t){var n=e.firstChild;if(n&&n===e.lastChild&&n.nodeType===3){n.nodeValue=t;return}}e.textContent=t}var pn=new Set(`animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp`.split(` `));function mn(e,t,n){var r=t.indexOf(`--`)===0;n==null||typeof n==`boolean`||n===``?r?e.setProperty(t,``):t===`float`?e.cssFloat=``:e[t]=``:r?e.setProperty(t,n):typeof n!=`number`||n===0||pn.has(t)?t===`float`?e.cssFloat=n:e[t]=(``+n).trim():e[t]=n+`px`}function hn(e,t,n){if(t!=null&&typeof t!=`object`)throw Error(s(62));if(e=e.style,n!=null){for(var r in n)!n.hasOwnProperty(r)||t!=null&&t.hasOwnProperty(r)||(r.indexOf(`--`)===0?e.setProperty(r,``):r===`float`?e.cssFloat=``:e[r]=``,L=!0);for(var i in t)r=t[i],t.hasOwnProperty(i)&&n[i]!==r&&(mn(e,i,r),L=!0)}else for(var a in t)t.hasOwnProperty(a)&&mn(e,a,t[a])}function gn(e){if(e.indexOf(`-`)===-1)return!1;switch(e){case`annotation-xml`:case`color-profile`:case`font-face`:case`font-face-src`:case`font-face-uri`:case`font-face-format`:case`font-face-name`:case`missing-glyph`:return!1;default:return!0}}var _n=/* @__PURE__ */ new Map([[`acceptCharset`,`accept-charset`],[`htmlFor`,`for`],[`httpEquiv`,`http-equiv`],[`crossOrigin`,`crossorigin`],[`accentHeight`,`accent-height`],[`alignmentBaseline`,`alignment-baseline`],[`arabicForm`,`arabic-form`],[`baselineShift`,`baseline-shift`],[`capHeight`,`cap-height`],[`clipPath`,`clip-path`],[`clipRule`,`clip-rule`],[`colorInterpolation`,`color-interpolation`],[`colorInterpolationFilters`,`color-interpolation-filters`],[`colorProfile`,`color-profile`],[`colorRendering`,`color-rendering`],[`dominantBaseline`,`dominant-baseline`],[`enableBackground`,`enable-background`],[`fillOpacity`,`fill-opacity`],[`fillRule`,`fill-rule`],[`floodColor`,`flood-color`],[`floodOpacity`,`flood-opacity`],[`fontFamily`,`font-family`],[`fontSize`,`font-size`],[`fontSizeAdjust`,`font-size-adjust`],[`fontStretch`,`font-stretch`],[`fontStyle`,`font-style`],[`fontVariant`,`font-variant`],[`fontWeight`,`font-weight`],[`glyphName`,`glyph-name`],[`glyphOrientationHorizontal`,`glyph-orientation-horizontal`],[`glyphOrientationVertical`,`glyph-orientation-vertical`],[`horizAdvX`,`horiz-adv-x`],[`horizOriginX`,`horiz-origin-x`],[`imageRendering`,`image-rendering`],[`letterSpacing`,`letter-spacing`],[`lightingColor`,`lighting-color`],[`markerEnd`,`marker-end`],[`markerMid`,`marker-mid`],[`markerStart`,`marker-start`],[`maskType`,`mask-type`],[`overlinePosition`,`overline-position`],[`overlineThickness`,`overline-thickness`],[`paintOrder`,`paint-order`],[`panose-1`,`panose-1`],[`pointerEvents`,`pointer-events`],[`renderingIntent`,`rendering-intent`],[`shapeRendering`,`shape-rendering`],[`stopColor`,`stop-color`],[`stopOpacity`,`stop-opacity`],[`strikethroughPosition`,`strikethrough-position`],[`strikethroughThickness`,`strikethrough-thickness`],[`strokeDasharray`,`stroke-dasharray`],[`strokeDashoffset`,`stroke-dashoffset`],[`strokeLinecap`,`stroke-linecap`],[`strokeLinejoin`,`stroke-linejoin`],[`strokeMiterlimit`,`stroke-miterlimit`],[`strokeOpacity`,`stroke-opacity`],[`strokeWidth`,`stroke-width`],[`textAnchor`,`text-anchor`],[`textDecoration`,`text-decoration`],[`textRendering`,`text-rendering`],[`transformOrigin`,`transform-origin`],[`underlinePosition`,`underline-position`],[`underlineThickness`,`underline-thickness`],[`unicodeBidi`,`unicode-bidi`],[`unicodeRange`,`unicode-range`],[`unitsPerEm`,`units-per-em`],[`vAlphabetic`,`v-alphabetic`],[`vHanging`,`v-hanging`],[`vIdeographic`,`v-ideographic`],[`vMathematical`,`v-mathematical`],[`vectorEffect`,`vector-effect`],[`vertAdvY`,`vert-adv-y`],[`vertOriginX`,`vert-origin-x`],[`vertOriginY`,`vert-origin-y`],[`wordSpacing`,`word-spacing`],[`writingMode`,`writing-mode`],[`xmlnsXlink`,`xmlns:xlink`],[`xHeight`,`x-height`]]),vn=/^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;function yn(e){return vn.test(``+e)?`javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')`:e}function bn(){}var xn=null;function Sn(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var Cn=null,wn=null;function Tn(e){var t=Ft(e);if(t&&(e=t.stateNode)){var n=e[Tt]||null;a:switch(e=t.stateNode,t.type){case`input`:if(on(e,n.value,n.defaultValue,n.defaultValue,n.checked,n.defaultChecked,n.type,n.name),t=n.name,n.type===`radio`&&t!=null){for(n=e;n.parentNode;)n=n.parentNode;for(n=n.querySelectorAll(`input[name="`+an(``+t)+`"][type="radio"]`),t=0;t<n.length;t++){var r=n[t];if(r!==e&&r.form===e.form){var i=r[Tt]||null;if(!i)throw Error(s(90));on(r,i.value,i.defaultValue,i.defaultValue,i.checked,i.defaultChecked,i.type,i.name)}}for(t=0;t<n.length;t++)r=n[t],r.form===e.form&&nn(r)}break a;case`textarea`:un(e,n.value,n.defaultValue);break a;case`select`:t=n.value,t!=null&&ln(e,!!n.multiple,t,!1)}}}var En=!1;function Dn(e,t,n){if(En)return e(t,n);En=!0;try{return e(t)}finally{if(En=!1,(Cn!==null||wn!==null)&&(zd(),Cn&&(t=Cn,e=wn,wn=Cn=null,Tn(t),e)))for(t=0;t<e.length;t++)Tn(e[t])}}function On(e,t){var n=e.stateNode;if(n===null)return null;var r=n[Tt]||null;if(r===null)return null;n=r[t];a:switch(t){case`onClick`:case`onClickCapture`:case`onDoubleClick`:case`onDoubleClickCapture`:case`onMouseDown`:case`onMouseDownCapture`:case`onMouseMove`:case`onMouseMoveCapture`:case`onMouseUp`:case`onMouseUpCapture`:case`onMouseEnter`:(r=!r.disabled)||(e=e.type,r=e!==`button`&&e!==`input`&&e!==`select`&&e!==`textarea`),e=!r;break a;default:e=!1}if(e)return null;if(n&&typeof n!=`function`)throw Error(s(231,t,typeof n));return n}var kn=typeof window<`u`&&window.document!==void 0&&window.document.createElement!==void 0,An=!1;if(kn)try{var jn={};Object.defineProperty(jn,"passive",{get:function(){An=!0}}),window.addEventListener(`test`,jn,jn),window.removeEventListener(`test`,jn,jn)}catch{An=!1}var Mn=null,Nn=null,Pn=null;function Fn(){if(Pn)return Pn;var e,t=Nn,n=t.length,r,i=`value`in Mn?Mn.value:Mn.textContent,a=i.length;for(e=0;e<n&&t[e]===i[e];e++);var o=n-e;for(r=1;r<=o&&t[n-r]===i[a-r];r++);return Pn=i.slice(e,1<r?1-r:void 0)}function In(e){var t=e.keyCode;return`charCode`in e?(e=e.charCode,e===0&&t===13&&(e=13)):e=t,e===10&&(e=13),32<=e||e===13?e:0}function Ln(){return!0}function Rn(){return!1}function zn(e){function t(t,n,r,i,a){for(var o in this._reactName=t,this._targetInst=r,this.type=n,this.nativeEvent=i,this.target=a,this.currentTarget=null,e)e.hasOwnProperty(o)&&(t=e[o],this[o]=t?t(i):i[o]);return this.isDefaultPrevented=(i.defaultPrevented==null?!1===i.returnValue:i.defaultPrevented)?Ln:Rn,this.isPropagationStopped=Rn,this}return D(t.prototype,{preventDefault:function(){this.defaultPrevented=!0;var e=this.nativeEvent;e&&(e.preventDefault?e.preventDefault():typeof e.returnValue!=`unknown`&&(e.returnValue=!1),this.isDefaultPrevented=Ln)},stopPropagation:function(){var e=this.nativeEvent;e&&(e.stopPropagation?e.stopPropagation():typeof e.cancelBubble!=`unknown`&&(e.cancelBubble=!0),this.isPropagationStopped=Ln)},persist:function(){},isPersistent:Ln}),t}var Bn={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},Vn=zn(Bn),Hn=D({},Bn,{view:0,detail:0}),Un=zn(Hn),Wn,Gn,Kn,qn=D({},Hn,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:ir,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return`movementX`in e?e.movementX:(e!==Kn&&(Kn&&e.type===`mousemove`?(Wn=e.screenX-Kn.screenX,Gn=e.screenY-Kn.screenY):Gn=Wn=0,Kn=e),Wn)},movementY:function(e){return`movementY`in e?e.movementY:Gn}}),Jn=zn(qn),Yn=zn(D({},qn,{dataTransfer:0})),Xn=zn(D({},Hn,{relatedTarget:0})),Zn=zn(D({},Bn,{animationName:0,elapsedTime:0,pseudoElement:0})),Qn=zn(D({},Bn,{clipboardData:function(e){return`clipboardData`in e?e.clipboardData:window.clipboardData}})),$n=zn(D({},Bn,{data:0})),er={Esc:`Escape`,Spacebar:` `,Left:`ArrowLeft`,Up:`ArrowUp`,Right:`ArrowRight`,Down:`ArrowDown`,Del:`Delete`,Win:`OS`,Menu:`ContextMenu`,Apps:`ContextMenu`,Scroll:`ScrollLock`,MozPrintableKey:`Unidentified`},tr={8:`Backspace`,9:`Tab`,12:`Clear`,13:`Enter`,16:`Shift`,17:`Control`,18:`Alt`,19:`Pause`,20:`CapsLock`,27:`Escape`,32:` `,33:`PageUp`,34:`PageDown`,35:`End`,36:`Home`,37:`ArrowLeft`,38:`ArrowUp`,39:`ArrowRight`,40:`ArrowDown`,45:`Insert`,46:`Delete`,112:`F1`,113:`F2`,114:`F3`,115:`F4`,116:`F5`,117:`F6`,118:`F7`,119:`F8`,120:`F9`,121:`F10`,122:`F11`,123:`F12`,144:`NumLock`,145:`ScrollLock`,224:`Meta`},nr={Alt:`altKey`,Control:`ctrlKey`,Meta:`metaKey`,Shift:`shiftKey`};function rr(e){var t=this.nativeEvent;return t.getModifierState?t.getModifierState(e):(e=nr[e])?!!t[e]:!1}function ir(){return rr}var ar=zn(D({},Hn,{key:function(e){if(e.key){var t=er[e.key]||e.key;if(t!==`Unidentified`)return t}return e.type===`keypress`?(e=In(e),e===13?`Enter`:String.fromCharCode(e)):e.type===`keydown`||e.type===`keyup`?tr[e.keyCode]||`Unidentified`:``},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:ir,charCode:function(e){return e.type===`keypress`?In(e):0},keyCode:function(e){return e.type===`keydown`||e.type===`keyup`?e.keyCode:0},which:function(e){return e.type===`keypress`?In(e):e.type===`keydown`||e.type===`keyup`?e.keyCode:0}})),or=zn(D({},qn,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0})),sr=zn(D({},Bn,{submitter:0})),cr=zn(D({},Hn,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:ir})),lr=zn(D({},Bn,{propertyName:0,elapsedTime:0,pseudoElement:0})),ur=zn(D({},qn,{deltaX:function(e){return`deltaX`in e?e.deltaX:`wheelDeltaX`in e?-e.wheelDeltaX:0},deltaY:function(e){return`deltaY`in e?e.deltaY:`wheelDeltaY`in e?-e.wheelDeltaY:`wheelDelta`in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0})),dr=zn(D({},Bn,{newState:0,oldState:0,source:0})),fr=[9,13,27,32],pr=kn&&`CompositionEvent`in window,mr=null;kn&&`documentMode`in document&&(mr=document.documentMode);var hr=kn&&`TextEvent`in window&&!mr,gr=kn&&(!pr||mr&&8<mr&&11>=mr),_r=` `,vr=!1;function yr(e,t){switch(e){case`keyup`:return fr.indexOf(t.keyCode)!==-1;case`keydown`:return t.keyCode!==229;case`keypress`:case`mousedown`:case`focusout`:return!0;default:return!1}}function br(e){return e=e.detail,typeof e==`object`&&`data`in e?e.data:null}var xr=!1;function Sr(e,t){switch(e){case`compositionend`:return br(t);case`keypress`:return t.which===32?(vr=!0,_r):null;case`textInput`:return e=t.data,e===_r&&vr?null:e;default:return null}}function Cr(e,t){if(xr)return e===`compositionend`||!pr&&yr(e,t)?(e=Fn(),Pn=Nn=Mn=null,xr=!1,e):null;switch(e){case`paste`:return null;case`keypress`:if(!(t.ctrlKey||t.altKey||t.metaKey)||t.ctrlKey&&t.altKey){if(t.char&&1<t.char.length)return t.char;if(t.which)return String.fromCharCode(t.which)}return null;case`compositionend`:return gr&&t.locale!==`ko`?null:t.data;default:return null}}var wr={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function Tr(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t===`input`?!!wr[e.type]:t===`textarea`}function Er(e,t,n,r){Cn?wn?wn.push(r):wn=[r]:Cn=r,t=Jf(t,`onChange`),0<t.length&&(n=new Vn(`onChange`,`change`,null,n,r),e.push({event:n,listeners:t}))}var Dr=null,Or=null;function kr(e){Vf(e,0)}function Ar(e){if(nn(It(e)))return e}function jr(e,t){if(e===`change`)return t}var Mr=!1;if(kn){var Nr;if(kn){var Pr=`oninput`in document;if(!Pr){var Fr=document.createElement(`div`);Fr.setAttribute(`oninput`,`return;`),Pr=typeof Fr.oninput==`function`}Nr=Pr}else Nr=!1;Mr=Nr&&(!document.documentMode||9<document.documentMode)}function Ir(){Dr&&(Dr.detachEvent(`onpropertychange`,Lr),Or=Dr=null)}function Lr(e){if(e.propertyName===`value`&&Ar(Or)){var t=[];Er(t,Or,e,Sn(e)),Dn(kr,t)}}function Rr(e,t,n){e===`focusin`?(Ir(),Dr=t,Or=n,Dr.attachEvent(`onpropertychange`,Lr)):e===`focusout`&&Ir()}function zr(e){if(e===`selectionchange`||e===`keyup`||e===`keydown`)return Ar(Or)}function Br(e,t){if(e===`click`)return Ar(t)}function Vr(e,t){if(e===`input`||e===`change`)return Ar(t)}function Hr(e,t){return e===t&&(e!==0||1/e==1/t)||e!==e&&t!==t}var Ur=typeof Object.is==`function`?Object.is:Hr;function Wr(e,t){if(Ur(e,t))return!0;if(typeof e!=`object`||!e||typeof t!=`object`||!t)return!1;var n=Object.keys(e),r=Object.keys(t);if(n.length!==r.length)return!1;for(r=0;r<n.length;r++){var i=n[r];if(!Le.call(t,i)||!Ur(e[i],t[i]))return!1}return!0}function Gr(e){if(e||=typeof document<`u`?document:void 0,e===void 0)return null;try{return e.activeElement||e.body}catch{return e.body}}function Kr(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function qr(e,t){var n=Kr(e);e=0;for(var r;n;){if(n.nodeType===3){if(r=e+n.textContent.length,e<=t&&r>=t)return{node:n,offset:t-e};e=r}a:{for(;n;){if(n.nextSibling){n=n.nextSibling;break a}n=n.parentNode}n=void 0}n=Kr(n)}}function Jr(e,t){return e&&t?e===t?!0:e&&e.nodeType===3?!1:t&&t.nodeType===3?Jr(e,t.parentNode):`contains`in e?e.contains(t):e.compareDocumentPosition?!!(e.compareDocumentPosition(t)&16):!1:!1}function Yr(e){e=e!=null&&e.ownerDocument!=null&&e.ownerDocument.defaultView!=null?e.ownerDocument.defaultView:window;for(var t=Gr(e.document);t instanceof e.HTMLIFrameElement;){try{var n=typeof t.contentWindow.location.href==`string`}catch{n=!1}if(n)e=t.contentWindow;else break;t=Gr(e.document)}return t}function Xr(e){var t=e&&e.nodeName&&e.nodeName.toLowerCase();return t&&(t===`input`&&(e.type===`text`||e.type===`search`||e.type===`tel`||e.type===`url`||e.type===`password`)||t===`textarea`||e.contentEditable===`true`)}var Zr=kn&&`documentMode`in document&&11>=document.documentMode,Qr=null,$r=null,ei=null,ti=!1;function ni(e,t,n){var r=n.window===n?n.document:n.nodeType===9?n:n.ownerDocument;ti||Qr==null||Qr!==Gr(r)||(r=Qr,`selectionStart`in r&&Xr(r)?r={start:r.selectionStart,end:r.selectionEnd}:(r=(r.ownerDocument&&r.ownerDocument.defaultView||window).getSelection(),r={anchorNode:r.anchorNode,anchorOffset:r.anchorOffset,focusNode:r.focusNode,focusOffset:r.focusOffset}),ei&&Wr(ei,r)||(ei=r,r=Jf($r,`onSelect`),0<r.length&&(t=new Vn(`onSelect`,`select`,null,t,n),e.push({event:t,listeners:r}),t.target=Qr)))}function ri(e,t){var n={};return n[e.toLowerCase()]=t.toLowerCase(),n[`Webkit`+e]=`webkit`+t,n[`Moz`+e]=`moz`+t,n}var ii={animationend:ri(`Animation`,`AnimationEnd`),animationiteration:ri(`Animation`,`AnimationIteration`),animationstart:ri(`Animation`,`AnimationStart`),transitionrun:ri(`Transition`,`TransitionRun`),transitionstart:ri(`Transition`,`TransitionStart`),transitioncancel:ri(`Transition`,`TransitionCancel`),transitionend:ri(`Transition`,`TransitionEnd`)},ai={},oi={};kn&&(oi=document.createElement(`div`).style,`AnimationEvent`in window||(delete ii.animationend.animation,delete ii.animationiteration.animation,delete ii.animationstart.animation),`TransitionEvent`in window||delete ii.transitionend.transition);function si(e){if(ai[e])return ai[e];if(!ii[e])return e;var t=ii[e],n;for(n in t)if(t.hasOwnProperty(n)&&n in oi)return ai[e]=t[n];return e}var ci=si(`animationend`),li=si(`animationiteration`),ui=si(`animationstart`),di=si(`transitionrun`),fi=si(`transitionstart`),pi=si(`transitioncancel`),mi=si(`transitionend`),hi=/* @__PURE__ */ new Map,gi=`abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel`.split(` `);gi.push(`scrollEnd`);function _i(e,t){hi.set(e,t),Ht(t,[e])}var vi=0;function yi(e,t){if(e.name!=null&&e.name!==`auto`)return e.name;if(t.autoName!==null)return t.autoName;e=bd.identifierPrefix;var n=vi++;return e=`_`+e+`t_`+n.toString(32)+`_`,t.autoName=e}function bi(e){if(e==null||typeof e==`string`)return e;var t=null,n=Od;if(n!==null)for(var r=0;r<n.length;r++){var i=e[n[r]];if(i!=null){if(i===`none`)return`none`;t=t==null?i:t+(` `+i)}}return t??e.default}function xi(e,t){return e=bi(e),t=bi(t),t==null?e===`auto`?null:e:t===`auto`?null:t}var Si=typeof reportError==`function`?reportError:function(e){if(typeof window==`object`&&typeof window.ErrorEvent==`function`){var t=new window.ErrorEvent(`error`,{bubbles:!0,cancelable:!0,message:typeof e==`object`&&e&&typeof e.message==`string`?String(e.message):String(e),error:e});if(!window.dispatchEvent(t))return}else if(typeof process==`object`&&typeof process.emit==`function`){process.emit(`uncaughtException`,e);return}console.error(e)},Ci=[],wi=0,Ti=0;function Ei(){for(var e=wi,t=Ti=wi=0;t<e;){var n=Ci[t];Ci[t++]=null;var r=Ci[t];Ci[t++]=null;var i=Ci[t];Ci[t++]=null;var a=Ci[t];if(Ci[t++]=null,r!==null&&i!==null){var o=r.pending;o===null?i.next=i:(i.next=o.next,o.next=i),r.pending=i}a!==0&&Ai(n,i,a)}}function Di(e,t,n,r){Ci[wi++]=e,Ci[wi++]=t,Ci[wi++]=n,Ci[wi++]=r,Ti|=r,e.lanes|=r,e=e.alternate,e!==null&&(e.lanes|=r)}function Oi(e,t,n,r){return Di(e,t,n,r),ji(e)}function ki(e,t){return Di(e,null,null,t),ji(e)}function Ai(e,t,n){e.lanes|=n;var r=e.alternate;r!==null&&(r.lanes|=n);for(var i=!1,a=e.return;a!==null;)a.childLanes|=n,r=a.alternate,r!==null&&(r.childLanes|=n),a.tag===22&&(e=a.stateNode,e===null||e._visibility&1||(i=!0)),e=a,a=a.return;return e.tag===3?(a=e.stateNode,i&&t!==null&&(i=31-et(n),e=a.hiddenUpdates,r=e[i],r===null?e[i]=[t]:r.push(t),t.lane=n|536870912),a):null}function ji(e){if(50<kd)throw kd=0,Ad=null,Error(s(185));for(var t=e.return;t!==null;)e=t,t=e.return;return e.tag===3?e.stateNode:null}var Mi={};function Ni(e,t,n,r){this.tag=e,this.key=n,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.refCleanup=this.ref=null,this.pendingProps=t,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=r,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function Pi(e,t,n,r){return new Ni(e,t,n,r)}function Fi(e){return e=e.prototype,!(!e||!e.isReactComponent)}function Ii(e,t){var n=e.alternate;return n===null?(n=Pi(e.tag,t,e.key,e.mode),n.elementType=e.elementType,n.type=e.type,n.stateNode=e.stateNode,n.alternate=e,e.alternate=n):(n.pendingProps=t,n.type=e.type,n.flags=0,n.subtreeFlags=0,n.deletions=null),n.flags=e.flags&1206910976,n.childLanes=e.childLanes,n.lanes=e.lanes,n.child=e.child,n.memoizedProps=e.memoizedProps,n.memoizedState=e.memoizedState,n.updateQueue=e.updateQueue,t=e.dependencies,n.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext},n.sibling=e.sibling,n.index=e.index,n.ref=e.ref,n.refCleanup=e.refCleanup,n}function Li(e,t){e.flags&=1206910978;var n=e.alternate;return n===null?(e.childLanes=0,e.lanes=t,e.child=null,e.subtreeFlags=0,e.memoizedProps=null,e.memoizedState=null,e.updateQueue=null,e.dependencies=null,e.stateNode=null):(e.childLanes=n.childLanes,e.lanes=n.lanes,e.child=n.child,e.subtreeFlags=0,e.deletions=null,e.memoizedProps=n.memoizedProps,e.memoizedState=n.memoizedState,e.updateQueue=n.updateQueue,e.type=n.type,t=n.dependencies,e.dependencies=t===null?null:{lanes:t.lanes,firstContext:t.firstContext}),e}function Ri(e,t,n,r,i,a){var o=0;if(r=e,typeof r==`function`)Fi(r)&&(o=1);else if(typeof r==`string`)o=qm(e,n,Se.current)?26:e===`html`||e===`head`||e===`body`?27:5;else a:switch(r){case ce:return e=Pi(31,n,t,i),e.elementType=ce,e.lanes=a,e;case A:return zi(n.children,i,a,t);case j:o=8,i|=24;break;case te:return e=Pi(12,n,t,i|2),e.elementType=te,e.lanes=a,e;case ie:return e=Pi(13,n,t,i),e.elementType=ie,e.lanes=a,e;case ae:return e=Pi(19,n,t,i),e.elementType=ae,e.lanes=a,e;case le:case de:return e=i|32,e=Pi(30,n,t,e),e.elementType=de,e.lanes=a,e.stateNode={autoName:null,paired:null,clones:null,ref:null},e;default:if(typeof r==`object`&&r)switch(r.$$typeof){case re:o=10;break a;case ne:o=9;break a;case M:o=11;break a;case oe:o=14;break a;case se:o=16,r=null;break a}o=29,n=Error(s(130,e===null?`null`:typeof e,``)),r=null}return t=Pi(o,n,t,i),t.elementType=e,t.type=r,t.lanes=a,t}function zi(e,t,n,r){return e=Pi(7,e,r,t),e.lanes=n,e}function Bi(e,t,n){return e=Pi(6,e,null,t),e.lanes=n,e}function Vi(e){var t=Pi(18,null,null,0);return t.stateNode=e,t}function Hi(e,t,n){return t=Pi(4,e.children===null?[]:e.children,e.key,t),t.lanes=n,t.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},t}var Ui=/* @__PURE__ */ new WeakMap;function Wi(e,t){if(typeof e==`object`&&e){var n=Ui.get(e);return n===void 0?(t={value:e,source:t,stack:Ie(t)},Ui.set(e,t),t):n}return{value:e,source:t,stack:Ie(t)}}var Gi=[],Ki=0,qi=null,Ji=0,Yi=[],Xi=0,Zi=null,Qi=1,$i=``;function ea(e,t){Gi[Ki++]=Ji,Gi[Ki++]=qi,qi=e,Ji=t}function ta(e,t,n){Yi[Xi++]=Qi,Yi[Xi++]=$i,Yi[Xi++]=Zi,Zi=e;var r=Qi;e=$i;var i=32-et(r)-1;r&=~(1<<i),n+=1;var a=32-et(t)+i;if(30<a){var o=i-i%5;a=(r&(1<<o)-1).toString(32),r>>=o,i-=o,Qi=1<<32-et(t)+i|n<<i|r,$i=a+e}else Qi=1<<a|n<<i|r,$i=e}function na(e){e.return!==null&&(ea(e,1),ta(e,1,0))}function ra(e){for(;e===qi;)qi=Gi[--Ki],Gi[Ki]=null,Ji=Gi[--Ki],Gi[Ki]=null;for(;e===Zi;)Zi=Yi[--Xi],Yi[Xi]=null,$i=Yi[--Xi],Yi[Xi]=null,Qi=Yi[--Xi],Yi[Xi]=null}function ia(e,t){Yi[Xi++]=Qi,Yi[Xi++]=$i,Yi[Xi++]=Zi,Qi=t.id,$i=t.overflow,Zi=e}var aa=null,R=null,z=!1,oa=null,sa=!1,ca=Error(s(519));function la(e){throw ha(Wi(Error(s(418,1<arguments.length&&arguments[1]!==void 0&&arguments[1]?`text`:`HTML`,``)),e)),ca}function ua(e){var t=e.stateNode,n=e.type,r=e.memoizedProps;switch(t[wt]=e,t[Tt]=r,n){case`dialog`:Q(`cancel`,t),Q(`close`,t);break;case`iframe`:case`object`:case`embed`:Q(`load`,t);break;case`video`:case`audio`:for(n=0;n<zf.length;n++)Q(zf[n],t);break;case`source`:Q(`error`,t);break;case`img`:case`image`:case`link`:Q(`error`,t),Q(`load`,t);break;case`details`:Q(`toggle`,t);break;case`input`:Q(`invalid`,t),sn(t,r.value,r.defaultValue,r.checked,r.defaultChecked,r.type,r.name,!0);break;case`select`:Q(`invalid`,t);break;case`textarea`:Q(`invalid`,t),dn(t,r.value,r.defaultValue,r.children)}n=r.children,typeof n!=`string`&&typeof n!=`number`&&typeof n!=`bigint`||t.textContent===``+n||!0===r.suppressHydrationWarning||ep(t.textContent,n)?(r.popover!=null&&(Q(`beforetoggle`,t),Q(`toggle`,t)),r.onScroll!=null&&Q(`scroll`,t),r.onScrollEnd!=null&&Q(`scrollend`,t),r.onClick!=null&&(t.onclick=bn),t=!0):t=!1,t||la(e,!0)}function da(e){for(aa=e.return;aa;)switch(aa.tag){case 5:case 31:case 13:sa=!1;return;case 27:case 3:sa=!0;return;default:aa=aa.return}}function fa(e){if(e!==aa)return!1;if(!z)return da(e),z=!0,!1;var t=e.tag,n;if((n=t!==3&&t!==27)&&((n=t===5)&&(n=e.type,n=n===`form`||n===`button`||pp(e.type,e.memoizedProps)),n=!n),n&&R&&la(e),da(e),t===13){if(e=e.memoizedState,e=e===null?null:e.dehydrated,!e)throw Error(s(317));R=dm(e)}else if(t===31){if(e=e.memoizedState,e=e===null?null:e.dehydrated,!e)throw Error(s(317));R=dm(e)}else t===27?(t=R,Sp(e.type)?(e=um,um=null,R=e):R=t):R=aa?lm(e.stateNode.nextSibling):null;return!0}function pa(){R=aa=null,z=!1}function ma(){var e=oa;return e!==null&&(pd===null?pd=e:pd.push.apply(pd,e),oa=null),e}function ha(e){oa===null?oa=[e]:oa.push(e)}var ga=be(null),_a=null,va=null;function ya(e,t,n){I(ga,t._currentValue),t._currentValue=n}function ba(e){e._currentValue=ga.current,xe(ga)}function xa(e,t,n){for(;e!==null;){var r=e.alternate;if((e.childLanes&t)===t?r!==null&&(r.childLanes&t)!==t&&(r.childLanes|=t):(e.childLanes|=t,r!==null&&(r.childLanes|=t)),e===n)break;e=e.return}}function Sa(e,t,n,r){var i=e.child;for(i!==null&&(i.return=e);i!==null;){var a=i.dependencies;if(a!==null){var o=i.child;a=a.firstContext;a:for(;a!==null;){var c=a;a=i;for(var l=0;l<t.length;l++)if(c.context===t[l]){a.lanes|=n,c=a.alternate,c!==null&&(c.lanes|=n),xa(a.return,n,e),r||(o=null);break a}a=c.next}}else if(i.tag===18){if(o=i.return,o===null)throw Error(s(341));o.lanes|=n,a=o.alternate,a!==null&&(a.lanes|=n),xa(o,n,e),o=null}else i.tag===13&&i.memoizedState!==null&&i.memoizedState.dehydrated===null?(i.lanes|=n,o=i.alternate,o!==null&&(o.lanes|=n),xa(i.return,n,e),o=i.child,o=o===null?null:o.sibling):o=i.child;if(o!==null)o.return=i;else for(o=i;o!==null;){if(o===e){o=null;break}if(i=o.sibling,i!==null){i.return=o.return,o=i;break}o=o.return}i=o}}function Ca(e,t,n,r){e=null;for(var i=t,a=!1;i!==null;){if(!a){if(i.flags&524288)a=!0;else if(i.flags&262144)break}if(i.tag===10){var o=i.alternate;if(o===null)throw Error(s(387));if(o=o.memoizedProps,o!==null){var c=i.type;Ur(i.pendingProps.value,o.value)||(e===null?e=[c]:e.push(c))}}else if(i===Te.current){if(o=i.alternate,o===null)throw Error(s(387));o.memoizedState.memoizedState!==i.memoizedState.memoizedState&&(e===null?e=[sh]:e.push(sh))}i=i.return}return e!==null&&Sa(t,e,n,r),t.flags|=262144,e!==null}function wa(e){for(e=e.firstContext;e!==null;){if(!Ur(e.context._currentValue,e.memoizedValue))return!0;e=e.next}return!1}function Ta(e){_a=e,va=null,e=e.dependencies,e!==null&&(e.firstContext=null)}function Ea(e){return Oa(_a,e)}function Da(e,t){return _a===null&&Ta(e),Oa(e,t)}function Oa(e,t){var n=t._currentValue;if(t={context:t,memoizedValue:n,next:null},va===null){if(e===null)throw Error(s(308));va=t,e.dependencies={lanes:0,firstContext:t},e.flags|=524288}else va=va.next=t;return n}var ka=typeof AbortController<`u`?AbortController:function(){var e=[],t=this.signal={aborted:!1,addEventListener:function(t,n){e.push(n)}};this.abort=function(){t.aborted=!0,e.forEach(function(e){return e()})}},Aa=t.unstable_scheduleCallback,ja=t.unstable_NormalPriority,Ma={$$typeof:re,Consumer:null,Provider:null,_currentValue:null,_currentValue2:null,_threadCount:0};function Na(){return{controller:new ka,data:/* @__PURE__ */ new Map,refCount:0}}function Pa(e){e.refCount--,e.refCount===0&&Aa(ja,function(){e.controller.abort()})}function Fa(e,t){if(e.pendingLanes&4194048){var n=e.transitionTypes;for(n===null&&(n=e.transitionTypes=[]),e=0;e<t.length;e++){var r=t[e];n.indexOf(r)===-1&&n.push(r)}}}var Ia=null;function La(e){var t=e.transitionTypes;return e.transitionTypes=null,t}var Ra=null,za=0,Ba=0,Va=null;function Ha(e,t){if(Ra===null){var n=Ra=[];za=0,Ba=Pf(),Va={status:`pending`,value:void 0,then:function(e){n.push(e)}}}return za++,t.then(Ua,Ua),t}function Ua(){if(--za===0&&(Ia=null,Ra!==null)){Va!==null&&(Va.status=`fulfilled`);var e=Ra;Ra=null,Ba=0,Va=null;for(var t=0;t<e.length;t++)(0,e[t])()}}function Wa(e,t){var n=[],r={status:`pending`,value:null,reason:null,then:function(e){n.push(e)}};return e.then(function(){r.status=`fulfilled`,r.value=t;for(var e=0;e<n.length;e++)(0,n[e])(t)},function(e){for(r.status=`rejected`,r.reason=e,e=0;e<n.length;e++)(0,n[e])(void 0)}),r}var Ga=N.S;N.S=function(e,t){if(gd=He(),typeof t==`object`&&t&&typeof t.then==`function`&&Ha(e,t),Ia!==null)for(var n=bf;n!==null;)Fa(n,Ia),n=n.next;if(n=e.types,n!==null){for(var r=bf;r!==null;)Fa(r,n),r=r.next;if(Ba!==0){r=Ia,r===null&&(r=Ia=[]);for(var i=0;i<n.length;i++){var a=n[i];r.indexOf(a)===-1&&r.push(a)}}}Ga!==null&&Ga(e,t)};var Ka=be(null);function qa(){var e=Ka.current;return e===null?K.pooledCache:e}function Ja(e,t){t===null?I(Ka,Ka.current):I(Ka,t.pool)}function Ya(){var e=qa();return e===null?null:{parent:Ma._currentValue,pool:e}}var Xa=Error(s(460)),Za=Error(s(474)),Qa=Error(s(542)),$a={then:function(){}};function eo(e){return e=e.status,e===`fulfilled`||e===`rejected`}function to(e,t,n){switch(n=e[n],n===void 0?e.push(t):n!==t&&(t.then(bn,bn),t=n),t.status){case`fulfilled`:return t.value;case`rejected`:throw e=t.reason,ao(e),e===void 0&&!(`reason`in t)?Error(s(600)):e;default:if(typeof t.status==`string`)t.then(bn,bn);else{if(e=K,e!==null&&100<e.shellSuspendCounter)throw Error(s(482));e=t,e.status=`pending`,e.then(function(e){if(t.status===`pending`){var n=t;n.status=`fulfilled`,n.value=e}},function(e){if(t.status===`pending`){var n=t;n.status=`rejected`,n.reason=e}})}switch(t.status){case`fulfilled`:return t.value;case`rejected`:throw e=t.reason,ao(e),e}throw ro=t,Xa}}function no(e){try{var t=e._init;return t(e._payload)}catch(e){throw typeof e==`object`&&e&&typeof e.then==`function`?(ro=e,Xa):e}}var ro=null;function io(){if(ro===null)throw Error(s(459));var e=ro;return ro=null,e}function ao(e){if(e===Xa||e===Qa)throw Error(s(483))}var oo=null,so=0;function co(e){var t=so;return so+=1,oo===null&&(oo=[]),to(oo,e,t)}function lo(e,t){t=t.props.ref,e.ref=t===void 0?null:t}function uo(e,t){throw t.$$typeof===ee?Error(s(525)):(e=Object.prototype.toString.call(t),Error(s(31,e===`[object Object]`?`object with keys {`+Object.keys(t).join(`, `)+`}`:e)))}function fo(e){function t(t,n){if(e){var r=t.deletions;r===null?(t.deletions=[n],t.flags|=16):r.push(n)}}function n(n,r){if(!e)return null;for(;r!==null;)t(n,r),r=r.sibling;return null}function r(e){for(var t=/* @__PURE__ */ new Map;e!==null;)e.key===null?t.set(e.index,e):t.set(e.key,e),e=e.sibling;return t}function i(e,t){return e=Ii(e,t),e.index=0,e.sibling=null,e}function a(t,n,r){return t.index=r,e?(r=t.alternate,r===null?(t.flags|=134217730,n):(r=r.index,r<n?(t.flags|=2,n):r)):(t.flags|=1048576,n)}function o(t){return e&&t.alternate===null&&(t.flags|=134217730),t}function c(e,t,n,r){return t===null||t.tag!==6?(t=Bi(n,e.mode,r),t.return=e,t):(t=i(t,n),t.return=e,t)}function l(e,t,n,r){var a=n.type;return a===A?(e=d(e,t,n.props.children,r,n.key),lo(e,n),e):t!==null&&(t.elementType===a||typeof a==`object`&&a&&a.$$typeof===se&&no(a)===t.type)?(t=i(t,n.props),lo(t,n),t.return=e,t):(t=Ri(n.type,n.key,n.props,null,e.mode,r),lo(t,n),t.return=e,t)}function u(e,t,n,r){return t===null||t.tag!==4||t.stateNode.containerInfo!==n.containerInfo||t.stateNode.implementation!==n.implementation?(t=Hi(n,e.mode,r),t.return=e,t):(t=i(t,n.children||[]),t.return=e,t)}function d(e,t,n,r,a){return t===null||t.tag!==7?(t=zi(n,e.mode,r,a),t.return=e,t):(t=i(t,n),t.return=e,t)}function f(e,t,n){if(typeof t==`string`&&t!==``||typeof t==`number`||typeof t==`bigint`)return t=Bi(``+t,e.mode,n),t.return=e,t;if(typeof t==`object`&&t){switch(t.$$typeof){case O:return n=Ri(t.type,t.key,t.props,null,e.mode,n),lo(n,t),n.return=e,n;case k:return t=Hi(t,e.mode,n),t.return=e,t;case se:return t=no(t),f(e,t,n)}if(_e(t)||me(t))return t=zi(t,e.mode,n,null),t.return=e,t;if(typeof t.then==`function`)return f(e,co(t),n);if(t.$$typeof===re)return f(e,Da(e,t),n);uo(e,t)}return null}function p(e,t,n,r){var i=t===null?null:t.key;if(typeof n==`string`&&n!==``||typeof n==`number`||typeof n==`bigint`)return i===null?c(e,t,``+n,r):null;if(typeof n==`object`&&n){switch(n.$$typeof){case O:return n.key===i?l(e,t,n,r):null;case k:return n.key===i?u(e,t,n,r):null;case se:return n=no(n),p(e,t,n,r)}if(_e(n)||me(n))return i===null?d(e,t,n,r,null):null;if(typeof n.then==`function`)return p(e,t,co(n),r);if(n.$$typeof===re)return p(e,t,Da(e,n),r);uo(e,n)}return null}function m(e,t,n,r,i){if(typeof r==`string`&&r!==``||typeof r==`number`||typeof r==`bigint`)return e=e.get(n)||null,c(t,e,``+r,i);if(typeof r==`object`&&r){switch(r.$$typeof){case O:return e=e.get(r.key===null?n:r.key)||null,l(t,e,r,i);case k:return e=e.get(r.key===null?n:r.key)||null,u(t,e,r,i);case se:return r=no(r),m(e,t,n,r,i)}if(_e(r)||me(r))return e=e.get(n)||null,d(t,e,r,i,null);if(typeof r.then==`function`)return m(e,t,n,co(r),i);if(r.$$typeof===re)return m(e,t,n,Da(t,r),i);uo(t,r)}return null}function h(i,o,s,c){for(var l=null,u=null,d=o,h=o=0,g=null;d!==null&&h<s.length;h++){d.index>h?(g=d,d=null):g=d.sibling;var _=p(i,d,s[h],c);if(_===null){d===null&&(d=g);break}e&&d&&_.alternate===null&&t(i,d),o=a(_,o,h),u===null?l=_:u.sibling=_,u=_,d=g}if(h===s.length)return n(i,d),z&&ea(i,h),l;if(d===null){for(;h<s.length;h++)d=f(i,s[h],c),d!==null&&(o=a(d,o,h),u===null?l=d:u.sibling=d,u=d);return z&&ea(i,h),l}for(d=r(d);h<s.length;h++)g=m(d,i,h,s[h],c),g!==null&&(e&&(_=g.alternate,_!==null&&d.delete(_.key===null?h:_.key)),o=a(g,o,h),u===null?l=g:u.sibling=g,u=g);return e&&d.forEach(function(e){return t(i,e)}),z&&ea(i,h),l}function g(i,o,c,l){if(c==null)throw Error(s(151));for(var u=null,d=null,h=o,g=o=0,_=null,v=c.next();h!==null&&!v.done;g++,v=c.next()){h.index>g?(_=h,h=null):_=h.sibling;var y=p(i,h,v.value,l);if(y===null){h===null&&(h=_);break}e&&h&&y.alternate===null&&t(i,h),o=a(y,o,g),d===null?u=y:d.sibling=y,d=y,h=_}if(v.done)return n(i,h),z&&ea(i,g),u;if(h===null){for(;!v.done;g++,v=c.next())v=f(i,v.value,l),v!==null&&(o=a(v,o,g),d===null?u=v:d.sibling=v,d=v);return z&&ea(i,g),u}for(h=r(h);!v.done;g++,v=c.next())v=m(h,i,g,v.value,l),v!==null&&(e&&(_=v.alternate,_!==null&&h.delete(_.key===null?g:_.key)),o=a(v,o,g),d===null?u=v:d.sibling=v,d=v);return e&&h.forEach(function(e){return t(i,e)}),z&&ea(i,g),u}function _(e,r,a,c){if(typeof a==`object`&&a&&a.type===A&&a.key===null&&a.props.ref===void 0&&(a=a.props.children),typeof a==`object`&&a){switch(a.$$typeof){case O:a:{for(var l=a.key;r!==null;){if(r.key===l){if(l=a.type,l===A){if(r.tag===7){n(e,r.sibling),c=i(r,a.props.children),lo(c,a),c.return=e,e=c;break a}}else if(r.elementType===l||typeof l==`object`&&l&&l.$$typeof===se&&no(l)===r.type){n(e,r.sibling),c=i(r,a.props),lo(c,a),c.return=e,e=c;break a}n(e,r);break}t(e,r),r=r.sibling}a.type===A?(c=zi(a.props.children,e.mode,c,a.key),lo(c,a),c.return=e,e=c):(c=Ri(a.type,a.key,a.props,null,e.mode,c),lo(c,a),c.return=e,e=c)}return o(e);case k:a:{for(l=a.key;r!==null;){if(r.key===l){if(r.tag===4&&r.stateNode.containerInfo===a.containerInfo&&r.stateNode.implementation===a.implementation){n(e,r.sibling),c=i(r,a.children||[]),c.return=e,e=c;break a}n(e,r);break}t(e,r),r=r.sibling}c=Hi(a,e.mode,c),c.return=e,e=c}return o(e);case se:return a=no(a),_(e,r,a,c)}if(_e(a))return h(e,r,a,c);if(me(a)){if(l=me(a),typeof l!=`function`)throw Error(s(150));return a=l.call(a),g(e,r,a,c)}if(typeof a.then==`function`)return _(e,r,co(a),c);if(a.$$typeof===re)return _(e,r,Da(e,a),c);uo(e,a)}return typeof a==`string`&&a!==``||typeof a==`number`||typeof a==`bigint`?(a=``+a,r!==null&&r.tag===6?(n(e,r.sibling),c=i(r,a),c.return=e,e=c):(n(e,r),c=Bi(a,e.mode,c),c.return=e,e=c),o(e)):n(e,r)}return function(e,t,n,r){try{so=0;var i=_(e,t,n,r);return oo=null,i}catch(t){if(t===Xa||t===Qa)throw t;var a=Pi(29,t,null,e.mode);return a.lanes=r,a.return=e,a}}}var po=fo(!0),mo=fo(!1),ho=!1;function go(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,lanes:0,hiddenCallbacks:null},callbacks:null}}function _o(e,t){e=e.updateQueue,t.updateQueue===e&&(t.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,callbacks:null})}function vo(e){return{lane:e,tag:0,payload:null,callback:null,next:null}}function yo(e,t,n){var r=e.updateQueue;if(r===null)return null;if(r=r.shared,G&2){var i=r.pending;return i===null?t.next=t:(t.next=i.next,i.next=t),r.pending=t,t=ji(e),Ai(e,null,n),t}return Di(e,r,t,n),ji(e)}function bo(e,t,n){if(t=t.updateQueue,t!==null&&(t=t.shared,n&4194048)){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,_t(e,n)}}function xo(e,t){var n=e.updateQueue,r=e.alternate;if(r!==null&&(r=r.updateQueue,n===r)){var i=null,a=null;if(n=n.firstBaseUpdate,n!==null){do{var o={lane:n.lane,tag:n.tag,payload:n.payload,callback:null,next:null};a===null?i=a=o:a=a.next=o,n=n.next}while(n!==null);a===null?i=a=t:a=a.next=t}else i=a=t;n={baseState:r.baseState,firstBaseUpdate:i,lastBaseUpdate:a,shared:r.shared,callbacks:r.callbacks},e.updateQueue=n}else e=n.lastBaseUpdate,e===null?n.firstBaseUpdate=t:e.next=t,n.lastBaseUpdate=t}var So=!1;function Co(){if(So){var e=Va;if(e!==null)throw e}}function wo(e,t,n,r){So=!1;var i=e.updateQueue;ho=!1;var a=i.firstBaseUpdate,o=i.lastBaseUpdate,s=i.shared.pending;if(s!==null){i.shared.pending=null;var c=s,l=c.next;c.next=null,o===null?a=l:o.next=l,o=c;var u=e.alternate;u!==null&&(u=u.updateQueue,s=u.lastBaseUpdate,s!==o&&(s===null?u.firstBaseUpdate=l:s.next=l,u.lastBaseUpdate=c))}if(a!==null){var d=i.baseState;o=0,u=l=c=null,s=a;do{var f=s.lane&-536870913,p=f!==s.lane;if(p?(J&f)===f:(r&f)===f){f!==0&&f===Ba&&(So=!0),u!==null&&(u=u.next={lane:0,tag:s.tag,payload:s.payload,callback:null,next:null});a:{var m=e,h=s;f=t;var g=n;switch(h.tag){case 1:if(m=h.payload,typeof m==`function`){d=m.call(g,d,f);break a}d=m;break a;case 3:m.flags=m.flags&-65537|128;case 0:if(m=h.payload,f=typeof m==`function`?m.call(g,d,f):m,f==null)break a;d=D({},d,f);break a;case 2:ho=!0}}f=s.callback,f!==null&&(e.flags|=64,p&&(e.flags|=8192),p=i.callbacks,p===null?i.callbacks=[f]:p.push(f))}else p={lane:f,tag:s.tag,payload:s.payload,callback:s.callback,next:null},u===null?(l=u=p,c=d):u=u.next=p,o|=f;if(s=s.next,s===null){if(s=i.shared.pending,s===null)break;p=s,s=p.next,p.next=null,i.lastBaseUpdate=p,i.shared.pending=null}}while(1);u===null&&(c=d),i.baseState=c,i.firstBaseUpdate=l,i.lastBaseUpdate=u,a===null&&(i.shared.lanes=0),sd|=o,e.lanes=o,e.memoizedState=d}}function To(e,t){if(typeof e!=`function`)throw Error(s(191,e));e.call(t)}function Eo(e,t){var n=e.callbacks;if(n!==null)for(e.callbacks=null,e=0;e<n.length;e++)To(n[e],t)}var Do=be(null),Oo=be(0);function ko(e,t){e=ad,I(Oo,e),I(Do,t),ad=e|t.baseLanes}function Ao(){I(Oo,ad),I(Do,Do.current)}function jo(){ad=Oo.current,xe(Do),xe(Oo)}var Mo=be(null),No=null;function Po(e){var t=e.alternate;I(zo,zo.current&1),I(Mo,e),No===null&&(t===null||Do.current!==null||t.memoizedState!==null)&&(No=e)}function Fo(e){I(zo,zo.current),I(Mo,e),No===null&&(No=e)}function Io(e){e.tag===22?(I(zo,zo.current),I(Mo,e),No===null&&(No=e)):Lo()}function Lo(){I(zo,zo.current),I(Mo,Mo.current)}function Ro(e){xe(Mo),No===e&&(No=null),xe(zo)}var zo=be(0);function Bo(e,t){I(Mo,Mo.current),I(zo,t)}function Vo(e){xe(zo),xe(Mo),No===e&&(No=null)}function Ho(e){for(var t=e;t!==null;){if(t.tag===13){var n=t.memoizedState;if(n!==null&&(n=n.dehydrated,n===null||om(n)||sm(n)))return t}else if(t.tag===19&&t.memoizedProps.revealOrder!==`independent`){if(t.flags&128)return t}else if(t.child!==null){t.child.return=t,t=t.child;continue}if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return null;t=t.return}t.sibling.return=t.return,t=t.sibling}return null}var Uo=0,B=null,V=null,Wo=null,Go=!1,Ko=!1,qo=!1,Jo=0,Yo=0,Xo=null,Zo=0;function Qo(){throw Error(s(321))}function $o(e,t){if(t===null)return!1;for(var n=0;n<t.length&&n<e.length;n++)if(!Ur(e[n],t[n]))return!1;return!0}function es(e,t,n,r,i,a){return Uo=a,B=t,t.memoizedState=null,t.updateQueue=null,t.lanes=0,N.H=e===null||e.memoizedState===null?_c:vc,qo=!1,a=n(r,i),qo=!1,Ko&&(a=ns(t,n,r,i)),ts(e),a}function ts(e){N.H=gc;var t=V!==null&&V.next!==null;if(Uo=0,Wo=V=B=null,Go=!1,Yo=0,Xo=null,t)throw Error(s(300));e===null||Fc||(e=e.dependencies,e!==null&&wa(e)&&(Fc=!0))}function ns(e,t,n,r){B=e;var i=0;do{if(Ko&&(Xo=null),Yo=0,Ko=!1,25<=i)throw Error(s(301));if(i+=1,Wo=V=null,e.updateQueue!=null){var a=e.updateQueue;a.lastEffect=null,a.events=null,a.stores=null,a.memoCache!=null&&(a.memoCache.index=0)}N.H=yc,a=t(n,r)}while(Ko);return a}function rs(){var e=N.H,t=e.useState()[0];return t=typeof t.then==`function`?us(t):t,e=e.useState()[0],(V===null?null:V.memoizedState)!==e&&(B.flags|=1024),t}function is(){var e=Jo!==0;return Jo=0,e}function as(e,t,n){t.updateQueue=e.updateQueue,t.flags&=-2053,e.lanes&=~n}function os(e){if(Go){for(e=e.memoizedState;e!==null;){var t=e.queue;t!==null&&(t.pending=null),e=e.next}Go=!1}Uo=0,Wo=V=B=null,Ko=!1,Yo=Jo=0,Xo=null}function ss(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return Wo===null?B.memoizedState=Wo=e:Wo=Wo.next=e,Wo}function cs(){if(V===null){var e=B.alternate;e=e===null?null:e.memoizedState}else e=V.next;var t=Wo===null?B.memoizedState:Wo.next;if(t!==null)Wo=t,V=e;else{if(e===null)throw B.alternate===null?Error(s(467)):Error(s(310));V=e,e={memoizedState:V.memoizedState,baseState:V.baseState,baseQueue:V.baseQueue,queue:V.queue,next:null},Wo===null?B.memoizedState=Wo=e:Wo=Wo.next=e}return Wo}function ls(){return{lastEffect:null,events:null,stores:null,memoCache:null}}function us(e){var t=Yo;return Yo+=1,Xo===null&&(Xo=[]),e=to(Xo,e,t),t=B,(Wo===null?t.memoizedState:Wo.next)===null&&(t=t.alternate,N.H=t===null||t.memoizedState===null?_c:vc),e}function ds(e){if(typeof e==`object`&&e){if(typeof e.then==`function`)return us(e);if(e.$$typeof===fe)return;if(e.$$typeof===re)return Ea(e)}throw Error(s(438,String(e)))}function fs(e){var t=null,n=B.updateQueue;if(n!==null&&(t=n.memoCache),t==null){var r=B.alternate;r!==null&&(r=r.updateQueue,r!==null&&(r=r.memoCache,r!=null&&(t={data:r.data.map(function(e){return e.slice()}),index:0})))}if(t??={data:[],index:0},n===null&&(n=ls(),B.updateQueue=n),n.memoCache=t,n=t.data[t.index],n===void 0)for(n=t.data[t.index]=Array(e),r=0;r<e;r++)n[r]=ue;return t.index++,n}function ps(e,t){return typeof t==`function`?t(e):t}function ms(e){return hs(cs(),V,e)}function hs(e,t,n){var r=e.queue;if(r===null)throw Error(s(311));r.lastRenderedReducer=n;var i=e.baseQueue,a=r.pending;if(a!==null){if(i!==null){var o=i.next;i.next=a.next,a.next=o}t.baseQueue=i=a,r.pending=null}if(a=e.baseState,i===null)e.memoizedState=a;else{t=i.next;var c=o=null,l=null,u=t,d=!1;do{var f=u.lane&-536870913;if(f===u.lane?(Uo&f)===f:(J&f)===f){var p=u.revertLane;if(p===0)l!==null&&(l=l.next={lane:0,revertLane:0,gesture:null,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null}),f===Ba&&(d=!0);else if((Uo&p)===p){u=u.next,p===Ba&&(d=!0);continue}else f={lane:0,revertLane:u.revertLane,gesture:null,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null},l===null?(c=l=f,o=a):l=l.next=f,B.lanes|=p,sd|=p;f=u.action,qo&&n(a,f),a=u.hasEagerState?u.eagerState:n(a,f)}else p={lane:f,revertLane:u.revertLane,gesture:u.gesture,action:u.action,hasEagerState:u.hasEagerState,eagerState:u.eagerState,next:null},l===null?(c=l=p,o=a):l=l.next=p,B.lanes|=f,sd|=f;u=u.next}while(u!==null&&u!==t);if(l===null?o=a:l.next=c,!Ur(a,e.memoizedState)&&(Fc=!0,d&&(n=Va,n!==null)))throw n;e.memoizedState=a,e.baseState=o,e.baseQueue=l,r.lastRenderedState=a}return i===null&&(r.lanes=0),[e.memoizedState,r.dispatch]}function gs(e){var t=cs(),n=t.queue;if(n===null)throw Error(s(311));n.lastRenderedReducer=e;var r=n.dispatch,i=n.pending,a=t.memoizedState;if(i!==null){n.pending=null;var o=i=i.next;do a=e(a,o.action),o=o.next;while(o!==i);Ur(a,t.memoizedState)||(Fc=!0),t.memoizedState=a,t.baseQueue===null&&(t.baseState=a),n.lastRenderedState=a}return[a,r]}function _s(e,t,n){var r=B,i=cs(),a=z;if(a){if(n===void 0)throw Error(s(407));n=n()}else n=t();var o=!Ur((V||i).memoizedState,n);if(o&&(i.memoizedState=n,Fc=!0),i=i.queue,Hs(bs.bind(null,r,i,e),[e]),e=i.getSnapshot!==t||o||Wo!==null&&!!(Wo.memoizedState.tag&1),Ls(e?9:8,{destroy:void 0},ys.bind(null,r,i,n,t),null),e){if(r.flags|=2048,K===null)throw Error(s(349));a||Uo&127||vs(r,t,n)}return n}function vs(e,t,n){e.flags|=16384,e={getSnapshot:t,value:n},t=B.updateQueue,t===null?(t=ls(),B.updateQueue=t,t.stores=[e]):(n=t.stores,n===null?t.stores=[e]:n.push(e))}function ys(e,t,n,r){t.value=n,t.getSnapshot=r,xs(t)&&Ss(e)}function bs(e,t,n){return n(function(){xs(t)&&Ss(e)})}function xs(e){var t=e.getSnapshot;e=e.value;try{var n=t();return!Ur(e,n)}catch{return!0}}function Ss(e){var t=ki(e,2);t!==null&&Pd(t,e,2)}function Cs(e){var t=ss();if(typeof e==`function`){var n=e;if(e=n(),qo){$e(!0);try{n()}finally{$e(!1)}}}return t.memoizedState=t.baseState=e,t.queue={pending:null,lanes:0,dispatch:null,lastRenderedReducer:ps,lastRenderedState:e},t}function ws(e,t,n,r){return e.baseState=n,hs(e,V,typeof r==`function`?r:ps)}function Ts(e,t,n,r,i){if(pc(e))throw Error(s(485));if(e=t.action,e!==null){var a={payload:i,action:e,next:null,isTransition:!0,status:`pending`,value:null,reason:null,listeners:[],then:function(e){a.listeners.push(e)}};N.T===null?a.isTransition=!1:n(!0),r(a),n=t.pending,n===null?(a.next=t.pending=a,Es(t,a)):(a.next=n.next,t.pending=n.next=a)}}function Es(e,t){var n=t.action,r=t.payload,i=e.state;if(t.isTransition){var a=N.T,o={};o.types=a===null?null:a.types,N.T=o;try{var s=n(i,r),c=N.S;c!==null&&c(o,s),Ds(e,t,s)}catch(n){ks(e,t,n)}finally{a!==null&&o.types!==null&&(a.types=o.types),N.T=a}}else try{a=n(i,r),Ds(e,t,a)}catch(n){ks(e,t,n)}}function Ds(e,t,n){typeof n==`object`&&n&&typeof n.then==`function`?n.then(function(n){Os(e,t,n)},function(n){return ks(e,t,n)}):Os(e,t,n)}function Os(e,t,n){t.status=`fulfilled`,t.value=n,As(t),e.state=n,t=e.pending,t!==null&&(n=t.next,n===t?e.pending=null:(n=n.next,t.next=n,Es(e,n)))}function ks(e,t,n){var r=e.pending;if(e.pending=null,r!==null){r=r.next;do t.status=`rejected`,t.reason=n,As(t),t=t.next;while(t!==r)}e.action=null}function As(e){e=e.listeners;for(var t=0;t<e.length;t++)(0,e[t])()}function js(e,t){return t}function Ms(e,t){if(z){var n=K.formState;if(n!==null){a:{var r=B;if(z){if(R){b:{for(var i=R,a=sa;i.nodeType!==8;)if(!a||(i=lm(i.nextSibling),i===null)){i=null;break b}a=i.data,i=a===`F!`||a===`F`?i:null}if(i){R=lm(i.nextSibling),r=i.data===`F!`;break a}}la(r)}r=!1}r&&(t=n[0])}}return n=ss(),n.memoizedState=n.baseState=t,r={pending:null,lanes:0,dispatch:null,lastRenderedReducer:js,lastRenderedState:t},n.queue=r,n=uc.bind(null,B,r),r.dispatch=n,r=Cs(!1),a=fc.bind(null,B,!1,r.queue),r=ss(),i={state:t,dispatch:null,action:e,pending:null},r.queue=i,n=Ts.bind(null,B,i,a,n),i.dispatch=n,r.memoizedState=e,[t,n,!1]}function Ns(e){return Ps(cs(),V,e)}function Ps(e,t,n){if(t=hs(e,t,js)[0],e=ms(ps)[0],typeof t==`object`&&t&&typeof t.then==`function`)try{var r=us(t)}catch(e){throw e===Xa?Qa:e}else r=t;t=cs();var i=t.queue,a=i.dispatch;return n!==t.memoizedState&&(B.flags|=2048,Ls(9,{destroy:void 0},Fs.bind(null,i,n),null)),[r,a,e]}function Fs(e,t){e.action=t}function Is(e){var t=cs(),n=V;if(n!==null)return Ps(t,n,e);cs(),t=t.memoizedState,n=cs();var r=n.queue.dispatch;return n.memoizedState=e,[t,r,!1]}function Ls(e,t,n,r){return e={tag:e,create:n,deps:r,inst:t,next:null},t=B.updateQueue,t===null&&(t=ls(),B.updateQueue=t),n=t.lastEffect,n===null?t.lastEffect=e.next=e:(r=n.next,n.next=e,e.next=r,t.lastEffect=e),e}function Rs(){return cs().memoizedState}function zs(e,t,n,r){var i=ss();B.flags|=e,i.memoizedState=Ls(1|t,{destroy:void 0},n,r===void 0?null:r)}function Bs(e,t,n,r){var i=cs();r=r===void 0?null:r;var a=i.memoizedState.inst;V!==null&&r!==null&&$o(r,V.memoizedState.deps)?i.memoizedState=Ls(t,a,n,r):(B.flags|=e,i.memoizedState=Ls(1|t,a,n,r))}function Vs(e,t){zs(8390656,8,e,t)}function Hs(e,t){Bs(2048,8,e,t)}function Us(e){B.flags|=4;var t=B.updateQueue;if(t===null)t=ls(),B.updateQueue=t,t.events=[e];else{var n=t.events;n===null?t.events=[e]:n.push(e)}}function Ws(e){var t=cs().memoizedState;return Us({ref:t,nextImpl:e}),function(){if(G&2)throw Error(s(440));return t.impl.apply(void 0,arguments)}}function Gs(e,t){return Bs(4,2,e,t)}function Ks(e,t){return Bs(4,4,e,t)}function qs(e,t){if(typeof t==`function`){e=e();var n=t(e);return function(){typeof n==`function`?n():t(null)}}if(t!=null)return e=e(),t.current=e,function(){t.current=null}}function Js(e,t,n){n=n==null?null:n.concat([e]),Bs(4,4,qs.bind(null,t,e),n)}function Ys(){}function Xs(e,t){var n=cs();t=t===void 0?null:t;var r=n.memoizedState;return t!==null&&$o(t,r[1])?r[0]:(n.memoizedState=[e,t],e)}function Zs(e,t){var n=cs();t=t===void 0?null:t;var r=n.memoizedState;if(t!==null&&$o(t,r[1]))return r[0];if(r=e(),qo){$e(!0);try{e()}finally{$e(!1)}}return n.memoizedState=[r,t],r}function Qs(e,t,n){return n===void 0||Uo&1073741824&&!(J&261930)?e.memoizedState=t:(e.memoizedState=n,e=Md(),B.lanes|=e,sd|=e,n)}function $s(e,t,n,r){return Ur(n,t)?n:Do.current===null?!(Uo&106)||Uo&1073741824&&!(J&261930)?(Fc=!0,e.memoizedState=n):(e=Md(),B.lanes|=e,sd|=e,t):(e=Qs(e,n,r),Ur(e,t)||(Fc=!0),e)}function ec(e,t,n,r,i){var a=P.p;P.p=a!==0&&8>a?a:8;var o=N.T,s={};s.types=o===null?null:o.types,N.T=s,fc(e,!1,t,n);try{var c=i(),l=N.S;l!==null&&l(s,c),typeof c==`object`&&c&&typeof c.then==`function`?dc(e,t,Wa(c,r),jd(e)):dc(e,t,r,jd(e))}catch(n){dc(e,t,{then:function(){},status:`rejected`,reason:n},jd())}finally{P.p=a,o!==null&&s.types!==null&&(o.types=s.types),N.T=o}}function tc(){}function nc(e,t,n,r){if(e.tag!==5)throw Error(s(476));var i=rc(e).queue;ec(e,i,t,ve,n===null?tc:function(){return ic(e),n(r)})}function rc(e){var t=e.memoizedState;if(t!==null)return t;t={memoizedState:ve,baseState:ve,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:ps,lastRenderedState:ve},next:null};var n={};return t.next={memoizedState:n,baseState:n,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:ps,lastRenderedState:n},next:null},e.memoizedState=t,e=e.alternate,e!==null&&(e.memoizedState=t),t}function ic(e){var t=rc(e);t.next===null&&(t=e.alternate.memoizedState),dc(e,t.next.queue,{},jd())}function ac(){return Ea(sh)}function oc(){return cs().memoizedState}function sc(){return cs().memoizedState}function cc(e){for(var t=e.return;t!==null;){switch(t.tag){case 24:case 3:var n=jd();e=vo(n);var r=yo(t,e,n);r!==null&&(Pd(r,t,n),bo(r,t,n)),t={cache:Na()},e.payload=t;return}t=t.return}}function lc(e,t,n){var r=jd();n={lane:r,revertLane:0,gesture:null,action:n,hasEagerState:!1,eagerState:null,next:null},pc(e)?mc(t,n):(n=Oi(e,t,n,r),n!==null&&(Pd(n,e,r),hc(n,t,r)))}function uc(e,t,n){dc(e,t,n,jd())}function dc(e,t,n,r){var i={lane:r,revertLane:0,gesture:null,action:n,hasEagerState:!1,eagerState:null,next:null};if(pc(e))mc(t,i);else{var a=e.alternate;if(e.lanes===0&&(a===null||a.lanes===0)&&(a=t.lastRenderedReducer,a!==null))try{var o=t.lastRenderedState,s=a(o,n);if(i.hasEagerState=!0,i.eagerState=s,Ur(s,o))return Di(e,t,i,0),K===null&&Ei(),!1}catch{}if(n=Oi(e,t,i,r),n!==null)return Pd(n,e,r),hc(n,t,r),!0}return!1}function fc(e,t,n,r){if(r={lane:2,revertLane:Pf(),gesture:null,action:r,hasEagerState:!1,eagerState:null,next:null},pc(e)){if(t)throw Error(s(479))}else t=Oi(e,n,r,2),t!==null&&Pd(t,e,2)}function pc(e){var t=e.alternate;return e===B||t!==null&&t===B}function mc(e,t){Ko=Go=!0;var n=e.pending;n===null?t.next=t:(t.next=n.next,n.next=t),e.pending=t}function hc(e,t,n){if(n&4194048){var r=t.lanes;r&=e.pendingLanes,n|=r,t.lanes=n,_t(e,n)}}var gc={readContext:Ea,use:ds,useCallback:Qo,useContext:Qo,useEffect:Qo,useImperativeHandle:Qo,useLayoutEffect:Qo,useInsertionEffect:Qo,useMemo:Qo,useReducer:Qo,useRef:Qo,useState:Qo,useDebugValue:Qo,useDeferredValue:Qo,useTransition:Qo,useSyncExternalStore:Qo,useId:Qo,useHostTransitionStatus:Qo,useFormState:Qo,useActionState:Qo,useOptimistic:Qo,useMemoCache:Qo,useCacheRefresh:Qo,useEffectEvent:Qo},_c={readContext:Ea,use:ds,useCallback:function(e,t){return ss().memoizedState=[e,t===void 0?null:t],e},useContext:Ea,useEffect:Vs,useImperativeHandle:function(e,t,n){n=n==null?null:n.concat([e]),zs(4194308,4,qs.bind(null,t,e),n)},useLayoutEffect:function(e,t){return zs(4194308,4,e,t)},useInsertionEffect:function(e,t){zs(4,2,e,t)},useMemo:function(e,t){var n=ss();t=t===void 0?null:t;var r=e();if(qo){$e(!0);try{e()}finally{$e(!1)}}return n.memoizedState=[r,t],r},useReducer:function(e,t,n){var r=ss();if(n!==void 0){var i=n(t);if(qo){$e(!0);try{n(t)}finally{$e(!1)}}}else i=t;return r.memoizedState=r.baseState=i,e={pending:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:i},r.queue=e,e=e.dispatch=lc.bind(null,B,e),[r.memoizedState,e]},useRef:function(e){var t=ss();return e={current:e},t.memoizedState=e},useState:function(e){e=Cs(e);var t=e.queue,n=uc.bind(null,B,t);return t.dispatch=n,[e.memoizedState,n]},useDebugValue:Ys,useDeferredValue:function(e,t){return Qs(ss(),e,t)},useTransition:function(){var e=Cs(!1);return e=ec.bind(null,B,e.queue,!0,!1),ss().memoizedState=e,[!1,e]},useSyncExternalStore:function(e,t,n){var r=B,i=ss();if(z){if(n===void 0)throw Error(s(407));n=n()}else{if(n=t(),K===null)throw Error(s(349));J&127||vs(r,t,n)}i.memoizedState=n;var a={value:n,getSnapshot:t};return i.queue=a,Vs(bs.bind(null,r,a,e),[e]),r.flags|=2048,Ls(9,{destroy:void 0},ys.bind(null,r,a,n,t),null),n},useId:function(){var e=ss(),t=K.identifierPrefix;if(z){var n=$i,r=Qi;n=(r&~(1<<32-et(r)-1)).toString(32)+n,t=`_`+t+`R_`+n,n=Jo++,0<n&&(t+=`H`+n.toString(32)),t+=`_`}else n=Zo++,t=`_`+t+`r_`+n.toString(32)+`_`;return e.memoizedState=t},useHostTransitionStatus:ac,useFormState:Ms,useActionState:Ms,useOptimistic:function(e){var t=ss();t.memoizedState=t.baseState=e;var n={pending:null,lanes:0,dispatch:null,lastRenderedReducer:null,lastRenderedState:null};return t.queue=n,t=fc.bind(null,B,!0,n),n.dispatch=t,[e,t]},useMemoCache:fs,useCacheRefresh:function(){return ss().memoizedState=cc.bind(null,B)},useEffectEvent:function(e){var t=ss(),n={impl:e};return t.memoizedState=n,function(){if(G&2)throw Error(s(440));return n.impl.apply(void 0,arguments)}}},vc={readContext:Ea,use:ds,useCallback:Xs,useContext:Ea,useEffect:Hs,useImperativeHandle:Js,useInsertionEffect:Gs,useLayoutEffect:Ks,useMemo:Zs,useReducer:ms,useRef:Rs,useState:function(){return ms(ps)},useDebugValue:Ys,useDeferredValue:function(e,t){return $s(cs(),V.memoizedState,e,t)},useTransition:function(){var e=ms(ps)[0],t=cs().memoizedState;return[typeof e==`boolean`?e:us(e),t]},useSyncExternalStore:_s,useId:oc,useHostTransitionStatus:ac,useFormState:Ns,useActionState:Ns,useOptimistic:function(e,t){return ws(cs(),V,e,t)},useMemoCache:fs,useCacheRefresh:sc,useEffectEvent:Ws},yc={readContext:Ea,use:ds,useCallback:Xs,useContext:Ea,useEffect:Hs,useImperativeHandle:Js,useInsertionEffect:Gs,useLayoutEffect:Ks,useMemo:Zs,useReducer:gs,useRef:Rs,useState:function(){return gs(ps)},useDebugValue:Ys,useDeferredValue:function(e,t){var n=cs();return V===null?Qs(n,e,t):$s(n,V.memoizedState,e,t)},useTransition:function(){var e=gs(ps)[0],t=cs().memoizedState;return[typeof e==`boolean`?e:us(e),t]},useSyncExternalStore:_s,useId:oc,useHostTransitionStatus:ac,useFormState:Is,useActionState:Is,useOptimistic:function(e,t){var n=cs();return V===null?(n.baseState=e,[e,n.queue.dispatch]):ws(n,V,e,t)},useMemoCache:fs,useCacheRefresh:sc,useEffectEvent:Ws};function bc(e,t,n,r){t=e.memoizedState,n=n(r,t),n=n==null?t:D({},t,n),e.memoizedState=n,e.lanes===0&&(e.updateQueue.baseState=n)}var xc={enqueueSetState:function(e,t,n){e=e._reactInternals;var r=jd(),i=vo(r);i.payload=t,n!=null&&(i.callback=n),t=yo(e,i,r),t!==null&&(Pd(t,e,r),bo(t,e,r))},enqueueReplaceState:function(e,t,n){e=e._reactInternals;var r=jd(),i=vo(r);i.tag=1,i.payload=t,n!=null&&(i.callback=n),t=yo(e,i,r),t!==null&&(Pd(t,e,r),bo(t,e,r))},enqueueForceUpdate:function(e,t){e=e._reactInternals;var n=jd(),r=vo(n);r.tag=2,t!=null&&(r.callback=t),t=yo(e,r,n),t!==null&&(Pd(t,e,n),bo(t,e,n))}};function Sc(e,t,n,r,i,a,o){return e=e.stateNode,typeof e.shouldComponentUpdate==`function`?e.shouldComponentUpdate(r,a,o):t.prototype&&t.prototype.isPureReactComponent?!Wr(n,r)||!Wr(i,a):!0}function Cc(e,t,n,r){e=t.state,typeof t.componentWillReceiveProps==`function`&&t.componentWillReceiveProps(n,r),typeof t.UNSAFE_componentWillReceiveProps==`function`&&t.UNSAFE_componentWillReceiveProps(n,r),t.state!==e&&xc.enqueueReplaceState(t,t.state,null)}function wc(e,t){var n=t;if(`ref`in t)for(var r in n={},t)r!==`ref`&&(n[r]=t[r]);if(e=e.defaultProps)for(var i in n===t&&(n=D({},n)),e)n[i]===void 0&&(n[i]=e[i]);return n}function Tc(e){Si(e)}function Ec(e){console.error(e)}function Dc(e){Si(e)}function Oc(e,t){try{var n=e.onUncaughtError;n(t.value,{componentStack:t.stack})}catch(e){setTimeout(function(){throw e})}}function kc(e,t,n){try{var r=e.onCaughtError;r(n.value,{componentStack:n.stack,errorBoundary:t.tag===1?t.stateNode:null})}catch(e){setTimeout(function(){throw e})}}function Ac(e,t,n){return n=vo(n),n.tag=3,n.payload={element:null},n.callback=function(){Oc(e,t)},n}function jc(e){return e=vo(e),e.tag=3,e}function Mc(e,t,n,r){var i=n.type.getDerivedStateFromError;if(typeof i==`function`){var a=r.value;e.payload=function(){return i(a)},e.callback=function(){kc(t,n,r)}}var o=n.stateNode;o!==null&&typeof o.componentDidCatch==`function`&&(e.callback=function(){kc(t,n,r),typeof i!=`function`&&(yd===null?yd=/* @__PURE__ */ new Set([this]):yd.add(this));var e=r.stack;this.componentDidCatch(r.value,{componentStack:e===null?``:e})})}function Nc(e,t,n,r,i){if(n.flags|=32768,typeof r==`object`&&r&&typeof r.then==`function`){if(t=n.alternate,t!==null&&Ca(t,n,i,!0),n=Mo.current,n!==null){switch(n.tag){case 31:case 13:case 19:return No===null?Kd():n.alternate===null&&od===0&&(od=3),n.flags&=-257,n.flags|=65536,n.lanes=i,r===$a?n.flags|=16384:(t=n.updateQueue,t===null?n.updateQueue=/* @__PURE__ */ new Set([r]):t.add(r),mf(e,r,i)),!1;case 22:return n.flags|=65536,r===$a?n.flags|=16384:(t=n.updateQueue,t===null?(t={transitions:null,markerInstances:null,retryQueue:/* @__PURE__ */ new Set([r])},n.updateQueue=t):(n=t.retryQueue,n===null?t.retryQueue=/* @__PURE__ */ new Set([r]):n.add(r)),mf(e,r,i)),!1}throw Error(s(435,n.tag))}return mf(e,r,i),Kd(),!1}if(z)return t=Mo.current,t===null?(r!==ca&&(t=Error(s(423),{cause:r}),ha(Wi(t,n))),e=e.current.alternate,e.flags|=65536,i&=-i,e.lanes|=i,r=Wi(r,n),i=Ac(e.stateNode,r,i),xo(e,i),od!==4&&(od=2)):(!(t.flags&65536)&&(t.flags|=256),t.flags|=65536,t.lanes=i,r!==ca&&(e=Error(s(422),{cause:r}),ha(Wi(e,n)))),!1;var a=Error(s(520),{cause:r});if(a=Wi(a,n),fd===null?fd=[a]:fd.push(a),od!==4&&(od=2),t===null)return!0;r=Wi(r,n),n=t;do{switch(n.tag){case 3:return n.flags|=65536,e=i&-i,n.lanes|=e,e=Ac(n.stateNode,r,e),xo(n,e),!1;case 1:if(t=n.type,a=n.stateNode,!(n.flags&128)&&(typeof t.getDerivedStateFromError==`function`||a!==null&&typeof a.componentDidCatch==`function`&&(yd===null||!yd.has(a))))return n.flags|=65536,i&=-i,n.lanes|=i,i=jc(i),Mc(i,e,n,r),xo(n,i),!1;break;case 22:if(n.memoizedState!==null)return n.flags|=65536,!1}n=n.return}while(n!==null);return!1}var Pc=Error(s(461)),Fc=!1;function Ic(e,t,n,r){t.child=e===null?mo(t,null,n,r):po(t,e.child,n,r)}function Lc(e,t,n,r,i){n=n.render;var a=t.ref;if(`ref`in r){var o={};for(var s in r)s!==`ref`&&(o[s]=r[s])}else o=r;return Ta(t),r=es(e,t,n,o,a,i),s=is(),e!==null&&!Fc?(as(e,t,i),dl(e,t,i)):(z&&s&&na(t),t.flags|=1,Ic(e,t,r,i),t.child)}function Rc(e,t,n,r,i){if(e===null){var a=n.type;return typeof a==`function`&&!Fi(a)&&a.defaultProps===void 0&&n.compare===null?(t.tag=15,t.type=a,zc(e,t,a,r,i)):(e=Ri(n.type,null,r,t,t.mode,i),e.ref=t.ref,e.return=t,t.child=e)}if(a=e.child,!fl(e,i)){var o=a.memoizedProps;if(n=n.compare,n=n===null?Wr:n,n(o,r)&&e.ref===t.ref)return dl(e,t,i)}return t.flags|=1,e=Ii(a,r),e.ref=t.ref,e.return=t,t.child=e}function zc(e,t,n,r,i){if(e!==null){var a=e.memoizedProps;if(Wr(a,r)&&e.ref===t.ref){if(Fc=!1,t.pendingProps=r=a,fl(e,i))e.flags&131072&&(Fc=!0);else return t.lanes=e.lanes,dl(e,t,i)}}return qc(e,t,n,r,i)}function Bc(e,t,n,r){var i=r.children,a=e===null?null:e.memoizedState;if(e===null&&t.stateNode===null&&(t.stateNode={_visibility:1,_pendingMarkers:null,_retryCache:null,_transitions:null}),r.mode===`hidden`){if(t.flags&128){if(a=a===null?n:a.baseLanes|n,e!==null){for(r=t.child=e.child,i=0;r!==null;)i=i|r.lanes|r.childLanes,r=r.sibling;r=i&~a}else r=0,t.child=null;return Hc(e,t,a,n,r)}if(n&536870912)t.memoizedState={baseLanes:0,cachePool:null},e!==null&&Ja(t,a===null?null:a.cachePool),a===null?Ao():ko(t,a),Io(t);else return r=t.lanes=536870912,Hc(e,t,a===null?n:a.baseLanes|n,n,r)}else a===null?(e!==null&&Ja(t,null),Ao(),Lo()):(Ja(t,a.cachePool),ko(t,a),Lo(),t.memoizedState=null);return Ic(e,t,i,n),t.child}function Vc(e,t){return e!==null&&e.tag===22||t.stateNode!==null||(t.stateNode={_visibility:1,_pendingMarkers:null,_retryCache:null,_transitions:null}),t.sibling}function Hc(e,t,n,r,i){var a=qa();return a=a===null?null:{parent:Ma._currentValue,pool:a},t.memoizedState={baseLanes:n,cachePool:a},e!==null&&Ja(t,null),Ao(),Io(t),e!==null&&Ca(e,t,r,!0),t.childLanes=i,null}function Uc(e,t){return t=nl({mode:t.mode,children:t.children},e.mode),t.ref=e.ref,e.child=t,t.return=e,t}function Wc(e,t,n){return po(t,e.child,null,n),e=Uc(t,t.pendingProps),e.flags|=2,Ro(t),t.memoizedState=null,e}function Gc(e,t,n){var r=t.pendingProps,i=!!(t.flags&128);if(t.flags&=-129,e===null){if(z){if(r.mode===`hidden`)return e=Uc(t,r),t.lanes=536870912,e.memoizedState={baseLanes:0,cachePool:null},Vc(null,e);if(Fo(t),(e=R)?(e=am(e,sa),e=e!==null&&e.data===`&`?e:null,e!==null&&(t.memoizedState={dehydrated:e,treeContext:Zi===null?null:{id:Qi,overflow:$i},retryLane:536870912,hydrationErrors:null},n=Vi(e),n.return=t,t.child=n,aa=t,R=null)):e=null,e===null)throw la(t);return t.lanes=536870912,null}return Uc(t,r)}var a=e.memoizedState;if(a!==null){var o=a.dehydrated;if(Fo(t),i){if(t.flags&256)t.flags&=-257,t=Wc(e,t,n);else if(t.memoizedState!==null)t.child=e.child,t.flags|=128,t=null;else throw Error(s(558))}else if(Fc||Ca(e,t,n,!1),i=(n&e.childLanes)!==0,Fc||i){if(Do.current===null){if(r=K,r!==null&&(o=vt(r,n),o!==0&&o!==a.retryLane))throw a.retryLane=o,ki(e,o),Pd(r,e,o),Pc;Kd()}t=Wc(e,t,n)}else e=a.treeContext,R=lm(o.nextSibling),aa=t,z=!0,oa=null,sa=!1,e!==null&&ia(t,e),t=Uc(t,r),t.flags|=134221824;return t}return e=Ii(e.child,{mode:r.mode,children:r.children}),e.ref=t.ref,t.child=e,e.return=t,e}function Kc(e,t){var n=t.ref;if(n===null)e!==null&&e.ref!==null&&(t.flags|=4194816);else{if(typeof n!=`function`&&typeof n!=`object`)throw Error(s(284));(e===null||e.ref!==n)&&(t.flags|=4194816)}}function qc(e,t,n,r,i){return Ta(t),n=es(e,t,n,r,void 0,i),r=is(),e!==null&&!Fc?(as(e,t,i),dl(e,t,i)):(z&&r&&na(t),t.flags|=1,Ic(e,t,n,i),t.child)}function Jc(e,t,n,r,i,a){return Ta(t),t.updateQueue=null,n=ns(t,r,n,i),ts(e),r=is(),e!==null&&!Fc?(as(e,t,a),dl(e,t,a)):(z&&r&&na(t),t.flags|=1,Ic(e,t,n,a),t.child)}function Yc(e,t,n,r,i){if(Ta(t),t.stateNode===null){var a=Mi,o=n.contextType;typeof o==`object`&&o&&(a=Ea(o)),a=new n(r,a),t.memoizedState=a.state!==null&&a.state!==void 0?a.state:null,a.updater=xc,t.stateNode=a,a._reactInternals=t,a=t.stateNode,a.props=r,a.state=t.memoizedState,a.refs={},go(t),o=n.contextType,a.context=typeof o==`object`&&o?Ea(o):Mi,a.state=t.memoizedState,o=n.getDerivedStateFromProps,typeof o==`function`&&(bc(t,n,o,r),a.state=t.memoizedState),typeof n.getDerivedStateFromProps==`function`||typeof a.getSnapshotBeforeUpdate==`function`||typeof a.UNSAFE_componentWillMount!=`function`&&typeof a.componentWillMount!=`function`||(o=a.state,typeof a.componentWillMount==`function`&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount==`function`&&a.UNSAFE_componentWillMount(),o!==a.state&&xc.enqueueReplaceState(a,a.state,null),wo(t,r,a,i),Co(),a.state=t.memoizedState),typeof a.componentDidMount==`function`&&(t.flags|=4194308),r=!0}else if(e===null){a=t.stateNode;var s=t.memoizedProps,c=wc(n,s);a.props=c;var l=a.context,u=n.contextType;o=Mi,typeof u==`object`&&u&&(o=Ea(u));var d=n.getDerivedStateFromProps;u=typeof d==`function`||typeof a.getSnapshotBeforeUpdate==`function`,s=t.pendingProps!==s,u||typeof a.UNSAFE_componentWillReceiveProps!=`function`&&typeof a.componentWillReceiveProps!=`function`||(s||l!==o)&&Cc(t,a,r,o),ho=!1;var f=t.memoizedState;a.state=f,wo(t,r,a,i),Co(),l=t.memoizedState,s||f!==l||ho?(typeof d==`function`&&(bc(t,n,d,r),l=t.memoizedState),(c=ho||Sc(t,n,c,r,f,l,o))?(u||typeof a.UNSAFE_componentWillMount!=`function`&&typeof a.componentWillMount!=`function`||(typeof a.componentWillMount==`function`&&a.componentWillMount(),typeof a.UNSAFE_componentWillMount==`function`&&a.UNSAFE_componentWillMount()),typeof a.componentDidMount==`function`&&(t.flags|=4194308)):(typeof a.componentDidMount==`function`&&(t.flags|=4194308),t.memoizedProps=r,t.memoizedState=l),a.props=r,a.state=l,a.context=o,r=c):(typeof a.componentDidMount==`function`&&(t.flags|=4194308),r=!1)}else{a=t.stateNode,_o(e,t),o=t.memoizedProps,u=wc(n,o),a.props=u,d=t.pendingProps,f=a.context,l=n.contextType,c=Mi,typeof l==`object`&&l&&(c=Ea(l)),s=n.getDerivedStateFromProps,(l=typeof s==`function`||typeof a.getSnapshotBeforeUpdate==`function`)||typeof a.UNSAFE_componentWillReceiveProps!=`function`&&typeof a.componentWillReceiveProps!=`function`||(o!==d||f!==c)&&Cc(t,a,r,c),ho=!1,f=t.memoizedState,a.state=f,wo(t,r,a,i),Co();var p=t.memoizedState;o!==d||f!==p||ho||e!==null&&e.dependencies!==null&&wa(e.dependencies)?(typeof s==`function`&&(bc(t,n,s,r),p=t.memoizedState),(u=ho||Sc(t,n,u,r,f,p,c)||e!==null&&e.dependencies!==null&&wa(e.dependencies))?(l||typeof a.UNSAFE_componentWillUpdate!=`function`&&typeof a.componentWillUpdate!=`function`||(typeof a.componentWillUpdate==`function`&&a.componentWillUpdate(r,p,c),typeof a.UNSAFE_componentWillUpdate==`function`&&a.UNSAFE_componentWillUpdate(r,p,c)),typeof a.componentDidUpdate==`function`&&(t.flags|=4),typeof a.getSnapshotBeforeUpdate==`function`&&(t.flags|=1024)):(typeof a.componentDidUpdate!=`function`||o===e.memoizedProps&&f===e.memoizedState||(t.flags|=4),typeof a.getSnapshotBeforeUpdate!=`function`||o===e.memoizedProps&&f===e.memoizedState||(t.flags|=1024),t.memoizedProps=r,t.memoizedState=p),a.props=r,a.state=p,a.context=c,r=u):(typeof a.componentDidUpdate!=`function`||o===e.memoizedProps&&f===e.memoizedState||(t.flags|=4),typeof a.getSnapshotBeforeUpdate!=`function`||o===e.memoizedProps&&f===e.memoizedState||(t.flags|=1024),r=!1)}return a=r,Kc(e,t),r=!!(t.flags&128),a||r?(a=t.stateNode,n=r&&typeof n.getDerivedStateFromError!=`function`?null:a.render(),t.flags|=1,e!==null&&r?(t.child=po(t,e.child,null,i),t.child=po(t,null,n,i)):Ic(e,t,n,i),t.memoizedState=a.state,e=t.child):e=dl(e,t,i),e}function Xc(e,t,n,r){return pa(),t.flags|=256,Ic(e,t,n,r),t.child}var Zc={dehydrated:null,treeContext:null,retryLane:0,hydrationErrors:null};function Qc(e){return{baseLanes:e,cachePool:Ya()}}function $c(e,t,n){return e=e===null?0:e.childLanes&~n,t&&(e|=ud),e}function el(e,t,n){var r=t.pendingProps,i=!1,a=!!(t.flags&128),o;if((o=a)||(o=e!==null&&e.memoizedState===null?!1:!!(zo.current&2)),o&&(i=!0,t.flags&=-129),o=!!(t.flags&32),t.flags&=-33,e===null){if(z){if(i?Po(t):Lo(),(e=R)?(e=am(e,sa),e=e!==null&&e.data!==`&`?e:null,e!==null&&(t.memoizedState={dehydrated:e,treeContext:Zi===null?null:{id:Qi,overflow:$i},retryLane:536870912,hydrationErrors:null},n=Vi(e),n.return=t,t.child=n,aa=t,R=null)):e=null,e===null)throw la(t);return t.lanes=sm(e)?32:536870912,null}return a=r.children,r=r.fallback,i?(Lo(),i=t.mode,a=nl({mode:`hidden`,children:a},i),r=zi(r,i,n,null),a.return=t,r.return=t,a.sibling=r,t.child=a,r=t.child,r.memoizedState=Qc(n),r.childLanes=$c(e,o,n),t.memoizedState=Zc,Vc(null,r)):(Po(t),tl(t,a))}var s=e.memoizedState;if(s!==null){var c=s.dehydrated;if(c!==null)return il(e,t,a,o,r,c,s,n)}return i?(Lo(),i=r.fallback,a=t.mode,s=e.child,c=s.sibling,r=Ii(s,{mode:`hidden`,children:r.children}),r.subtreeFlags=s.subtreeFlags&1206910976,c===null?(i=zi(i,a,n,null),i.flags|=2):i=Ii(c,i),i.return=t,r.return=t,r.sibling=i,t.child=r,Vc(null,r),r=t.child,i=e.child.memoizedState,i===null?i=Qc(n):(a=i.cachePool,a===null?a=Ya():(s=Ma._currentValue,a=a.parent===s?a:{parent:s,pool:s}),i={baseLanes:i.baseLanes|n,cachePool:a}),r.memoizedState=i,r.childLanes=$c(e,o,n),t.memoizedState=Zc,Vc(e.child,r)):(Po(t),n=e.child,e=n.sibling,n=Ii(n,{mode:`visible`,children:r.children}),n.return=t,n.sibling=null,e!==null&&(o=t.deletions,o===null?(t.deletions=[e],t.flags|=16):o.push(e)),t.child=n,t.memoizedState=null,n)}function tl(e,t){return t=nl({mode:`visible`,children:t},e.mode),t.return=e,e.child=t}function nl(e,t){return e=Pi(22,e,null,t),e.lanes=0,e}function rl(e,t,n){return po(t,e.child,null,n),e=tl(t,t.pendingProps.children),e.flags|=2,t.memoizedState=null,e}function il(e,t,n,r,i,a,o,c){if(n)return t.flags&256?(Po(t),t.flags&=-257,rl(e,t,c)):t.memoizedState===null?(Lo(),a=i.fallback,o=t.mode,i=nl({mode:`visible`,children:i.children},o),a=zi(a,o,c,null),a.flags|=2,i.return=t,a.return=t,i.sibling=a,t.child=i,po(t,e.child,null,c),i=t.child,i.memoizedState=Qc(c),i.childLanes=$c(e,r,c),t.memoizedState=Zc,Vc(null,i)):(Lo(),t.child=e.child,t.flags|=128,null);if(Po(t),sm(a)){if(r=a.nextSibling&&a.nextSibling.dataset,r)var l=r.dgst;return r=l,r!==``&&(i=Error(s(419)),i.stack=``,i.digest=r,ha({value:i,source:null,stack:null})),rl(e,t,c)}if(Fc||Ca(e,t,c,!1),r=(c&e.childLanes)!==0,Fc||r){if(Do.current!==null)return rl(e,t,c);if(r=K,r!==null&&(i=vt(r,c),i!==0&&i!==o.retryLane))throw o.retryLane=i,ki(e,i),Pd(r,e,i),Pc;return om(a)||Kd(),rl(e,t,c)}return om(a)?(t.flags|=192,t.child=e.child,null):(e=o.treeContext,R=lm(a.nextSibling),aa=t,z=!0,oa=null,sa=!1,e!==null&&ia(t,e),t=tl(t,i.children),t.flags|=134221824,t)}function al(e,t,n){e.lanes|=t;var r=e.alternate;r!==null&&(r.lanes|=t),xa(e.return,t,n)}function ol(e){for(var t=null;e!==null;){var n=e.alternate;n!==null&&Ho(n)===null&&(t=e),e=e.sibling}return t}function sl(e,t,n,r,i,a){var o=e.memoizedState;o===null?e.memoizedState={isBackwards:t,rendering:null,renderingStartTime:0,last:r,tail:n,tailMode:i,treeForkCount:a}:(o.isBackwards=t,o.rendering=null,o.renderingStartTime=0,o.last=r,o.tail=n,o.tailMode=i,o.treeForkCount=a)}function cl(e){var t=e.child;for(e.child=null;t!==null;){var n=t.sibling;t.sibling=e.child,e.child=t,t=n}}function ll(e,t,n){var r=t.pendingProps,i=r.revealOrder,a=r.tail;r=r.children;var o=zo.current;if(t.flags&128)return Bo(t,o),null;var s=!!(o&2);if(s?(o=o&1|2,t.flags|=128):o&=1,Bo(t,o),i===`backwards`&&e!==null?(cl(e),Ic(e,t,r,n),cl(e)):Ic(e,t,r,n),r=z?Ji:0,!s&&e!==null&&e.flags&128)a:for(e=t.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&al(e,n,t);else if(e.tag===19)al(e,n,t);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===t)break a;for(;e.sibling===null;){if(e.return===null||e.return===t)break a;e=e.return}e.sibling.return=e.return,e=e.sibling}switch(i){case`backwards`:n=ol(t.child),n===null?(i=t.child,t.child=null):(i=n.sibling,n.sibling=null,cl(t)),sl(t,!0,i,null,a,r);break;case`unstable_legacy-backwards`:for(n=null,i=t.child,t.child=null;i!==null;){if(e=i.alternate,e!==null&&Ho(e)===null){t.child=i;break}e=i.sibling,i.sibling=n,n=i,i=e}sl(t,!0,n,null,a,r);break;case`together`:sl(t,!1,null,null,void 0,r);break;case`independent`:t.memoizedState=null;break;default:n=ol(t.child),n===null?(i=t.child,t.child=null):(i=n.sibling,n.sibling=null),sl(t,!1,i,n,a,r)}return t.child}function ul(e,t,n){var r=t.pendingProps;return ya(t,t.type,r.value),Ic(e,t,r.children,n),t.child}function dl(e,t,n){if(e!==null&&(t.dependencies=e.dependencies),sd|=t.lanes,(n&t.childLanes)===0){if(e!==null){if(Ca(e,t,n,!1),(n&t.childLanes)===0)return null}else return null}if(e!==null&&t.child!==e.child)throw Error(s(153));if(t.child!==null){for(e=t.child,n=Ii(e,e.pendingProps),t.child=n,n.return=t;e.sibling!==null;)e=e.sibling,n=n.sibling=Ii(e,e.pendingProps),n.return=t;n.sibling=null}return t.child}function fl(e,t){return(e.lanes&t)!==0||(e=e.dependencies,!!(e!==null&&wa(e)))}function pl(e,t,n){switch(t.tag){case 3:Ee(t,t.stateNode.containerInfo),ya(t,Ma,e.memoizedState.cache),pa();break;case 27:case 5:Oe(t);break;case 4:Ee(t,t.stateNode.containerInfo);break;case 10:ya(t,t.type,t.memoizedProps.value);break;case 31:if(t.memoizedState!==null)return t.flags|=128,Fo(t),null;break;case 13:var r=t.memoizedState;if(r!==null){if(r.dehydrated!==null)return Po(t),t.flags|=128,null;r=Ca(e,t,n,!1);var i=t.child.childLanes;return r||(n&i)!==0?el(e,t,n):(Po(t),e=dl(e,t,n),e===null?null:e.sibling)}Po(t);break;case 19:if(t.flags&128)return ll(e,t,n);if(i=!!(e.flags&128),r=(n&t.childLanes)!==0,r||=(Ca(e,t,n,!1),(n&t.childLanes)!==0),i){if(r)return ll(e,t,n);t.flags|=128}if(i=t.memoizedState,i!==null&&(i.rendering=null,i.tail=null,i.lastEffect=null),Bo(t,zo.current),r)break;return null;case 22:return t.lanes=0,Bc(e,t,n,t.pendingProps);case 24:ya(t,Ma,e.memoizedState.cache)}return dl(e,t,n)}function ml(e,t,n){if(e!==null){if(e.memoizedProps!==t.pendingProps)Fc=!0;else{if(!fl(e,n)&&!(t.flags&128))return Fc=!1,pl(e,t,n);Fc=!!(e.flags&131072)}}else Fc=!1,z&&t.flags&1048576&&ta(t,Ji,t.index);switch(t.lanes=0,t.tag){case 16:a:{var r=t.pendingProps;if(e=no(t.elementType),t.type=e,typeof e==`function`)Fi(e)?(r=wc(e,r),t.tag=1,t=Yc(null,t,e,r,n)):(t.tag=0,t=qc(null,t,e,r,n));else{if(e!=null){var i=e.$$typeof;if(i===M){t.tag=11,t=Lc(null,t,e,r,n);break a}if(i===oe){t.tag=14,t=Rc(null,t,e,r,n);break a}if(i===re){t.tag=10,t.type=e,t=ul(null,t,n);break a}}throw t=ge(e)||e,Error(s(306,t,``))}}return t;case 0:return qc(e,t,t.type,t.pendingProps,n);case 1:return r=t.type,i=wc(r,t.pendingProps),Yc(e,t,r,i,n);case 3:a:{if(Ee(t,t.stateNode.containerInfo),e===null)throw Error(s(387));r=t.pendingProps;var a=t.memoizedState;i=a.element,_o(e,t),wo(t,r,null,n);var o=t.memoizedState;if(r=o.cache,ya(t,Ma,r),r!==a.cache&&Sa(t,[Ma],n,!0),Co(),r=o.element,a.isDehydrated){if(a={element:r,isDehydrated:!1,cache:o.cache},t.updateQueue.baseState=a,t.memoizedState=a,t.flags&256){t=Xc(e,t,r,n);break a}if(r!==i){i=Wi(Error(s(424)),t),ha(i),t=Xc(e,t,r,n);break a}switch(e=t.stateNode.containerInfo,e.nodeType){case 9:e=e.body;break;default:e=e.nodeName===`HTML`?e.ownerDocument.body:e}for(R=lm(e.firstChild),aa=t,z=!0,oa=null,sa=!0,n=mo(t,null,r,n),t.child=n;n;)n.flags=n.flags&-3|134221824,n=n.sibling}else{if(pa(),r===i){t=dl(e,t,n);break a}Ic(e,t,r,n)}t=t.child}return t;case 26:return Kc(e,t),e===null?(n=Nm(t.type,null,t.pendingProps,null))?t.memoizedState=n:z||(t.stateNode=fp(t.type,t.pendingProps,we.current,t)):t.memoizedState=Nm(t.type,e.memoizedProps,t.pendingProps,e.memoizedState),null;case 27:return Oe(t),e===null&&z&&(r=t.stateNode=hm(t.type,t.pendingProps,we.current),aa=t,sa=!0,i=R,Sp(t.type)?(um=i,R=lm(r.firstChild)):R=i),Ic(e,t,t.pendingProps.children,n),Kc(e,t),e===null&&(t.flags|=4194304),t.child;case 5:return e===null&&z&&((i=r=R)&&(r=rm(r,t.type,t.pendingProps,sa),r===null?i=!1:(t.stateNode=r,aa=t,R=lm(r.firstChild),sa=!1,i=!0)),i||la(t)),Oe(t),i=t.type,a=t.pendingProps,o=e===null?null:e.memoizedProps,r=a.children,pp(i,a)?r=null:o!==null&&pp(i,o)&&(t.flags|=32),t.memoizedState!==null&&(i=es(e,t,rs,null,null,n),sh._currentValue=i),Kc(e,t),Ic(e,t,r,n),t.child;case 6:return e===null&&z&&((e=n=R)&&(n=im(n,t.pendingProps,sa),n===null?e=!1:(t.stateNode=n,aa=t,R=null,e=!0)),e||la(t)),null;case 13:return el(e,t,n);case 4:return Ee(t,t.stateNode.containerInfo),r=t.pendingProps,e===null?t.child=po(t,null,r,n):Ic(e,t,r,n),t.child;case 11:return Lc(e,t,t.type,t.pendingProps,n);case 7:return r=t.pendingProps,Kc(e,t),Ic(e,t,r,n),t.child;case 8:return Ic(e,t,t.pendingProps.children,n),t.child;case 12:return Ic(e,t,t.pendingProps.children,n),t.child;case 10:return ul(e,t,n);case 9:return i=t.type._context,r=t.pendingProps.children,Ta(t),i=Ea(i),r=r(i),t.flags|=1,Ic(e,t,r,n),t.child;case 14:return Rc(e,t,t.type,t.pendingProps,n);case 15:return zc(e,t,t.type,t.pendingProps,n);case 19:return ll(e,t,n);case 31:return Gc(e,t,n);case 22:return Bc(e,t,n,t.pendingProps);case 24:return Ta(t),r=Ea(Ma),e===null?(i=qa(),i===null&&(i=K,a=Na(),i.pooledCache=a,a.refCount++,a!==null&&(i.pooledCacheLanes|=n),i=a),t.memoizedState={parent:r,cache:i},go(t),ya(t,Ma,i)):((e.lanes&n)!==0&&(_o(e,t),wo(t,null,null,n),Co()),i=e.memoizedState,a=t.memoizedState,i.parent===r?(r=a.cache,ya(t,Ma,r),r!==i.cache&&Sa(t,[Ma],n,!0)):(i={parent:r,cache:r},t.memoizedState=i,t.lanes===0&&(t.memoizedState=t.updateQueue.baseState=i),ya(t,Ma,r))),Ic(e,t,t.pendingProps.children,n),t.child;case 30:return t.stateNode===null&&(t.stateNode={autoName:null,paired:null,clones:null,ref:null}),r=t.pendingProps,r.name!=null&&r.name!==`auto`?t.flags|=e===null?18882560:18874368:z&&na(t),e!==null&&e.memoizedProps.name!==r.name?t.flags|=4194816:Kc(e,t),Ic(e,t,r.children,n),t.child;case 29:throw t.pendingProps}throw Error(s(156,t.tag))}function hl(e){e.flags|=4}function gl(e,t,n,r,i){var a;if((a=!!(e.mode&32))&&(a=n===null?Jm(t,r):Jm(t,r)&&(r.src!==n.src||r.srcSet!==n.srcSet)),a){if(e.flags|=16777216,(i&335544128)===i){if(e.stateNode.complete)e.flags|=8192;else if(Ud())e.flags|=8192;else throw ro=$a,Za}}else e.flags&=-16777217}function _l(e,t){if(t.type!==`stylesheet`||t.state.loading&4)e.flags&=-16777217;else if(e.flags|=16777216,!Ym(t)){if(Ud())e.flags|=8192;else throw ro=$a,Za}}function vl(e,t){t!==null&&(e.flags|=4),e.flags&16384&&(t=e.tag===22?536870912:ft(),e.lanes|=t,dd|=t)}function yl(e,t){if(!z)switch(e.tailMode){case`visible`:break;case`collapsed`:for(var n=e.tail,r=null;n!==null;)n.alternate!==null&&(r=n),n=n.sibling;r===null?t||e.tail===null?e.tail=null:e.tail.sibling=null:r.sibling=null;break;default:for(t=e.tail,n=null;t!==null;)t.alternate!==null&&(n=t),t=t.sibling;n===null?e.tail=null:n.sibling=null}}function H(e){var t=e.alternate!==null&&e.alternate.child===e.child,n=0,r=0;if(t)for(var i=e.child;i!==null;)n|=i.lanes|i.childLanes,r|=i.subtreeFlags&1206910976,r|=i.flags&1206910976,i.return=e,i=i.sibling;else for(i=e.child;i!==null;)n|=i.lanes|i.childLanes,r|=i.subtreeFlags,r|=i.flags,i.return=e,i=i.sibling;return e.subtreeFlags|=r,e.childLanes=n,t}function bl(e,t,n){var r=t.pendingProps;switch(ra(t),t.tag){case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return H(t),null;case 1:return H(t),null;case 3:return n=t.stateNode,r=null,e!==null&&(r=e.memoizedState.cache),t.memoizedState.cache!==r&&(t.flags|=2048),ba(Ma),De(),n.pendingContext&&(n.context=n.pendingContext,n.pendingContext=null),(e===null||e.child===null)&&(fa(t)?hl(t):e===null||e.memoizedState.isDehydrated&&!(t.flags&256)||(t.flags|=1024,ma())),H(t),null;case 26:var i=t.type,a=t.memoizedState;return e===null?(hl(t),a===null?(H(t),gl(t,i,null,r,n)):(H(t),_l(t,a))):a?a===e.memoizedState?(H(t),t.flags&=-16777217):(hl(t),H(t),_l(t,a)):(e=e.memoizedProps,e!==r&&hl(t),H(t),gl(t,i,e,r,n)),null;case 27:if(ke(t),n=we.current,i=t.type,e!==null&&t.stateNode!=null)e.memoizedProps!==r&&hl(t);else{if(!r){if(t.stateNode===null)throw Error(s(166));return H(t),t.subtreeFlags&=-33554433,null}e=Se.current,fa(t)?ua(t,e):(e=hm(i,r,n),t.stateNode=e,hl(t))}return H(t),t.subtreeFlags&=-33554433,null;case 5:if(ke(t),i=t.type,e!==null&&t.stateNode!=null)e.memoizedProps!==r&&hl(t);else{if(!r){if(t.stateNode===null)throw Error(s(166));return H(t),t.subtreeFlags&=-33554433,null}if(a=Se.current,fa(t))ua(t,a);else{var o=lp(we.current);switch(a){case 1:a=o.createElementNS(`http://www.w3.org/2000/svg`,i);break;case 2:a=o.createElementNS(`http://www.w3.org/1998/Math/MathML`,i);break;default:switch(i){case`svg`:a=o.createElementNS(`http://www.w3.org/2000/svg`,i);break;case`math`:a=o.createElementNS(`http://www.w3.org/1998/Math/MathML`,i);break;case`script`:a=o.createElement(`div`),a.innerHTML=`<script><\/script>`,a=a.removeChild(a.firstChild);break;case`select`:a=typeof r.is==`string`?o.createElement(`select`,{is:r.is}):o.createElement(`select`),r.multiple?a.multiple=!0:r.size&&(a.size=r.size);break;default:a=typeof r.is==`string`?o.createElement(i,{is:r.is}):o.createElement(i)}}a[wt]=t,a[Tt]=r;a:for(o=t.child;o!==null;){if(o.tag===5||o.tag===6)a.appendChild(o.stateNode);else if(o.tag!==4&&o.tag!==27&&o.child!==null){o.child.return=o,o=o.child;continue}if(o===t)break a;for(;o.sibling===null;){if(o.return===null||o.return===t)break a;o=o.return}o.sibling.return=o.return,o=o.sibling}t.stateNode=a;a:switch(np(a,i,r),i){case`button`:case`input`:case`select`:case`textarea`:r=!!r.autoFocus;break a;case`img`:r=!0;break a;default:r=!1}r&&hl(t)}}return H(t),t.subtreeFlags&=-33554433,gl(t,t.type,e===null?null:e.memoizedProps,t.pendingProps,n),null;case 6:if(e&&t.stateNode!=null)e.memoizedProps!==r&&hl(t);else{if(typeof r!=`string`&&t.stateNode===null)throw Error(s(166));if(e=we.current,fa(t)){if(e=t.stateNode,n=t.memoizedProps,r=null,i=aa,i!==null)switch(i.tag){case 27:case 5:r=i.memoizedProps}e[wt]=t,e=!!(e.nodeValue===n||r!==null&&!0===r.suppressHydrationWarning||ep(e.nodeValue,n)),e||la(t,!0)}else e=lp(e).createTextNode(r),e[wt]=t,t.stateNode=e}return H(t),null;case 31:if(n=t.memoizedState,e===null||e.memoizedState!==null){if(r=fa(t),n!==null){if(e===null){if(!r)throw Error(s(318));if(e=t.memoizedState,e=e===null?null:e.dehydrated,!e)throw Error(s(557));e[wt]=t}else pa(),!(t.flags&128)&&(t.memoizedState=null),t.flags|=4;H(t),e=!1}else n=ma(),e!==null&&e.memoizedState!==null&&(e.memoizedState.hydrationErrors=n),e=!0;if(!e)return t.flags&256?(Ro(t),t):(Ro(t),null);if(t.flags&128)throw Error(s(558))}return H(t),null;case 13:if(r=t.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(i=fa(t),r!==null&&r.dehydrated!==null){if(e===null){if(!i)throw Error(s(318));if(i=t.memoizedState,i=i===null?null:i.dehydrated,!i)throw Error(s(317));i[wt]=t}else pa(),!(t.flags&128)&&(t.memoizedState=null),t.flags|=4;H(t),i=!1}else i=ma(),e!==null&&e.memoizedState!==null&&(e.memoizedState.hydrationErrors=i),i=!0;if(!i)return t.flags&256?(Ro(t),t):(Ro(t),null)}return Ro(t),t.flags&128?(t.lanes=n,t):(n=r!==null,e=e!==null&&e.memoizedState!==null,n&&(r=t.child,i=null,r.alternate!==null&&r.alternate.memoizedState!==null&&r.alternate.memoizedState.cachePool!==null&&(i=r.alternate.memoizedState.cachePool.pool),a=null,r.memoizedState!==null&&r.memoizedState.cachePool!==null&&(a=r.memoizedState.cachePool.pool),a!==i&&(r.flags|=2048)),n!==e&&n&&(t.child.flags|=8192),vl(t,t.updateQueue),H(t),null);case 4:return De(),e===null&&Wf(t.stateNode.containerInfo),t.flags|=67108864,H(t),null;case 10:return ba(t.type),H(t),null;case 19:if(Vo(t),r=t.memoizedState,r===null)return H(t),null;if(i=!!(t.flags&128),a=r.rendering,a===null){if(i)yl(r,!1);else{if(od!==0||e!==null&&e.flags&128)for(e=t.child;e!==null;){if(a=Ho(e),a!==null){for(t.flags|=128,yl(r,!1),e=a.updateQueue,t.updateQueue=e,vl(t,e),t.subtreeFlags=0,e=n,n=t.child;n!==null;)Li(n,e),n=n.sibling;return Bo(t,zo.current&1|2),z&&ea(t,r.treeForkCount),t.child}e=e.sibling}r.tail!==null&&He()>_d&&(t.flags|=128,i=!0,yl(r,!1),t.lanes=4194304)}}else{if(!i){if(e=Ho(a),e!==null){if(t.flags|=128,i=!0,e=e.updateQueue,t.updateQueue=e,vl(t,e),yl(r,!0),r.tail===null&&r.tailMode!==`collapsed`&&r.tailMode!==`visible`&&!a.alternate&&!z)return H(t),null}else 2*He()-r.renderingStartTime>_d&&n!==536870912&&(t.flags|=128,i=!0,yl(r,!1),t.lanes=4194304)}r.isBackwards?(a.sibling=t.child,t.child=a):(e=r.last,e===null?t.child=a:e.sibling=a,r.last=a)}if(r.tail!==null){e=r.tail;a:{for(n=e;n!==null;){if(n.alternate!==null){n=!1;break a}n=n.sibling}n=!0}return r.rendering=e,r.tail=e.sibling,r.renderingStartTime=He(),e.sibling=null,a=zo.current,a=i?a&1|2:a&1,r.tailMode===`visible`||r.tailMode===`collapsed`||!n||z?Bo(t,a):(n=a,I(Mo,t),I(zo,n),No===null&&(No=t)),z&&ea(t,r.treeForkCount),e}return H(t),null;case 22:case 23:return Ro(t),jo(),r=t.memoizedState!==null,e===null?r&&(t.flags|=8192):e.memoizedState!==null!==r&&(t.flags|=8192),r?n&536870912&&!(t.flags&128)&&(H(t),t.subtreeFlags&6&&(t.flags|=8192)):H(t),n=t.updateQueue,n!==null&&vl(t,n.retryQueue),n=null,e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(n=e.memoizedState.cachePool.pool),r=null,t.memoizedState!==null&&t.memoizedState.cachePool!==null&&(r=t.memoizedState.cachePool.pool),r!==n&&(t.flags|=2048),e!==null&&xe(Ka),null;case 24:return n=null,e!==null&&(n=e.memoizedState.cache),t.memoizedState.cache!==n&&(t.flags|=2048),ba(Ma),H(t),null;case 25:return null;case 30:return t.flags|=33554432,H(t),null}throw Error(s(156,t.tag))}function xl(e,t){switch(ra(t),t.tag){case 1:return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 3:return ba(Ma),De(),e=t.flags,e&65536&&!(e&128)?(t.flags=e&-65537|128,t):null;case 26:case 27:case 5:return ke(t),null;case 31:if(t.memoizedState!==null){if(Ro(t),t.alternate===null)throw Error(s(340));pa()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 13:if(Ro(t),e=t.memoizedState,e!==null&&e.dehydrated!==null){if(t.alternate===null)throw Error(s(340));pa()}return e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 19:return Vo(t),e=t.flags,e&65536?(t.flags=e&-65537|128,e=t.memoizedState,e!==null&&(e.rendering=null,e.tail=null),t.flags|=4,t):null;case 4:return De(),null;case 10:return ba(t.type),null;case 22:case 23:return Ro(t),jo(),e!==null&&xe(Ka),e=t.flags,e&65536?(t.flags=e&-65537|128,t):null;case 24:return ba(Ma),null;case 25:return null;default:return null}}function Sl(e,t){switch(ra(t),t.tag){case 3:ba(Ma),De();break;case 26:case 27:case 5:ke(t);break;case 4:De();break;case 31:t.memoizedState!==null&&Ro(t);break;case 13:Ro(t);break;case 19:Vo(t);break;case 10:ba(t.type);break;case 22:case 23:Ro(t),jo(),e!==null&&xe(Ka);break;case 24:ba(Ma)}}function Cl(e,t){try{var n=t.updateQueue,r=n===null?null:n.lastEffect;if(r!==null){var i=r.next;n=i;do{if((n.tag&e)===e){r=void 0;var a=n.create,o=n.inst;r=a(),o.destroy=r}n=n.next}while(n!==i)}}catch(e){Z(t,t.return,e)}}function wl(e,t,n){try{var r=t.updateQueue,i=r===null?null:r.lastEffect;if(i!==null){var a=i.next;r=a;do{if((r.tag&e)===e){var o=r.inst,s=o.destroy;if(s!==void 0){o.destroy=void 0,i=t;var c=n,l=s;try{l()}catch(e){Z(i,c,e)}}}r=r.next}while(r!==a)}}catch(e){Z(t,t.return,e)}}function Tl(e){var t=e.updateQueue;if(t!==null){var n=e.stateNode;try{Eo(t,n)}catch(t){Z(e,e.return,t)}}}function El(e,t,n){n.props=wc(e.type,e.memoizedProps),n.state=e.memoizedState;try{n.componentWillUnmount()}catch(n){Z(e,t,n)}}function Dl(e,t){try{var n=e.ref;if(n!==null){switch(e.tag){case 26:case 27:case 5:var r=e.stateNode;break;case 30:var i=e.stateNode,a=yi(e.memoizedProps,i);(i.ref===null||i.ref.name!==a)&&(i.ref=Pp(a)),r=i.ref;break;case 7:if(e.stateNode===null){var o=new Fp(e);h(e.child,!1,Qp,o,void 0,void 0),e.stateNode=o}r=e.stateNode;break;default:r=e.stateNode}typeof n==`function`?e.refCleanup=n(r):n.current=r}}catch(n){Z(e,t,n)}}function Ol(e,t){var n=e.ref,r=e.refCleanup;if(n!==null){if(typeof r==`function`)try{r()}catch(n){Z(e,t,n)}finally{e.refCleanup=null,e=e.alternate,e!=null&&(e.refCleanup=null)}else if(typeof n==`function`)try{n(null)}catch(n){Z(e,t,n)}else n.current=null}}function kl(e,t){if((e.tag===5||e.tag===27||e.tag===6)&&e.alternate===null&&t!==null)for(var n=0;n<t.length;n++)em(e.stateNode,t[n])}function Al(e){for(var t=e.return;t!==null&&(Nl(t)&&em(e.stateNode,t.stateNode),!Ml(t));)t=t.return}function jl(e){for(var t=e.return;t!==null&&(Nl(t)&&tm(e.stateNode,t.stateNode),!Ml(t));)t=t.return}function Ml(e){return e.tag===5||e.tag===3||e.tag===27}function Nl(e){return e&&e.tag===7&&e.stateNode!==null}function Pl(e){var t=e.type,n=e.memoizedProps,r=e.stateNode;try{a:switch(t){case`button`:case`input`:case`select`:case`textarea`:n.autoFocus&&r.focus();break a;case`img`:n.src?r.src=n.src:n.srcSet&&(r.srcset=n.srcSet)}}catch(t){Z(e,e.return,t)}}function Fl(e,t,n){try{var r=e.stateNode;ip(r,e.type,n,t),r[Tt]=t}catch(t){Z(e,e.return,t)}}function Il(e){return e.tag===5||e.tag===3||e.tag===26||e.tag===27&&Sp(e.type)||e.tag===4}function Ll(e){a:for(;;){for(;e.sibling===null;){if(e.return===null||Il(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.tag===27&&Sp(e.type)||e.flags&2||e.child===null||e.tag===4)continue a;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Rl(e,t,n,r){var i=e.tag;if(i===5||i===6)i=e.stateNode,t?(n.nodeType===9?n.body:n.nodeName===`HTML`?n.ownerDocument.body:n).insertBefore(i,t):(t=n.nodeType===9?n.body:n.nodeName===`HTML`?n.ownerDocument.body:n,t.appendChild(i),n=n._reactRootContainer,n!=null||t.onclick!==null||(t.onclick=bn)),kl(e,r),L=!0;else if(i!==4&&(i===27&&(kl(e,r),r=null,Sp(e.type)&&(n=e.stateNode,t=null)),e=e.child,e!==null))for(Rl(e,t,n,r),e=e.sibling;e!==null;)Rl(e,t,n,r),e=e.sibling}function zl(e,t,n,r){var i=e.tag;if(i===5||i===6)i=e.stateNode,t?n.insertBefore(i,t):n.appendChild(i),kl(e,r),L=!0;else if(i!==4&&(i===27&&(kl(e,r),r=null,Sp(e.type)&&(n=e.stateNode)),e=e.child,e!==null))for(zl(e,t,n,r),e=e.sibling;e!==null;)zl(e,t,n,r),e=e.sibling}function Bl(e){var t=e.stateNode,n=e.memoizedProps;try{for(var r=e.type,i=t.attributes;i.length;)t.removeAttributeNode(i[0]);np(t,r,n),t[wt]=e,t[Tt]=n}catch(t){Z(e,e.return,t)}}var Vl=!1,Hl=null;function Ul(e){(e.tag===30||e.subtreeFlags&33554432)&&(Vl=!0)}var Wl=null;function Gl(){var e=Wl;return Wl=null,e}var Kl=0;function ql(e,t,n,r,i){return Kl=0,Jl(e.child,t,n,r,i)}function Jl(e,t,n,r,i){for(var a=!1;e!==null;){if(e.tag===5){var o=e.stateNode;if(r!==null){var s=Op(o);r.push(s),s.view&&(a=!0)}else a||Op(o).view&&(a=!0);Vl=!0,Tp(o,Kl===0?t:t+`_`+Kl,n),Kl++}else e.tag===22&&e.memoizedState!==null||e.tag===30&&i||Jl(e.child,t,n,r,i)&&(a=!0);e=e.sibling}return a}function Yl(e,t){for(;e!==null;)e.tag===5?Ep(e.stateNode,e.memoizedProps):e.tag===22&&e.memoizedState!==null||e.tag===30&&t||Yl(e.child,t),e=e.sibling}function Xl(e){if(e.subtreeFlags&18874368)for(e=e.child;e!==null;){if((e.tag!==22||e.memoizedState===null)&&(Xl(e),e.tag===30&&e.flags&18874368&&e.stateNode.paired)){var t=e.memoizedProps;if(t.name==null||t.name===`auto`)throw Error(s(544));var n=t.name;t=xi(t.default,t.share),t!==`none`&&(ql(e,n,t,null,!1)||Yl(e.child,!1))}e=e.sibling}}function Zl(e,t){if(e.tag===30){var n=e.stateNode,r=e.memoizedProps,i=yi(r,n),a=xi(r.default,n.paired?r.share:r.enter);a===`none`?Xl(e):ql(e,i,a,null,!1)?(Xl(e),n.paired||t||Nd(e,r.onEnter)):Yl(e.child,!1)}else if(e.subtreeFlags&33554432)for(e=e.child;e!==null;)Zl(e,t),e=e.sibling;else Xl(e)}function Ql(e){if(Hl!==null&&Hl.size!==0){var t=Hl;if(e.subtreeFlags&18874368)for(e=e.child;e!==null;){if(e.tag!==22||e.memoizedState===null){if(e.tag===30&&e.flags&18874368){var n=e.memoizedProps,r=n.name;if(r!=null&&r!==`auto`){var i=t.get(r);if(i!==void 0){var a=xi(n.default,n.share);if(a!==`none`&&(ql(e,r,a,null,!1)?(a=e.stateNode,i.paired=a,a.paired=i,Nd(e,n.onShare)):Yl(e.child,!1)),t.delete(r),t.size===0)break}}}Ql(e)}e=e.sibling}}}function $l(e){if(e.tag===30){var t=e.memoizedProps,n=yi(t,e.stateNode),r=Hl===null?void 0:Hl.get(n),i=xi(t.default,r===void 0?t.exit:t.share);i!==`none`&&(ql(e,n,i,null,!1)?r===void 0?Nd(e,t.onExit):(i=e.stateNode,r.paired=i,i.paired=r,Hl.delete(n),Nd(e,t.onShare)):Yl(e.child,!1)),Hl!==null&&Ql(e)}else if(e.subtreeFlags&33554432)for(e=e.child;e!==null;)$l(e),e=e.sibling;else Hl!==null&&Ql(e)}function eu(e){for(e=e.child;e!==null;){if(e.tag===30){var t=e.memoizedProps,n=yi(t,e.stateNode);t=xi(t.default,t.update),e.flags&=-5,t!==`none`&&ql(e,n,t,e.memoizedState=[],!1)}else e.subtreeFlags&33554432&&eu(e);e=e.sibling}}function tu(e){if(e.subtreeFlags&18874368)for(e=e.child;e!==null;){if(e.tag!==22||e.memoizedState===null){if(e.tag===30&&e.flags&18874368){var t=e.stateNode;t.paired!==null&&(t.paired=null,Yl(e.child,!1))}tu(e)}e=e.sibling}}function nu(e){if(e.tag===30)e.stateNode.paired=null,Yl(e.child,!1),tu(e);else if(e.subtreeFlags&33554432)for(e=e.child;e!==null;)nu(e),e=e.sibling;else tu(e)}function ru(e){for(e=e.child;e!==null;)e.tag===30?Yl(e.child,!1):e.subtreeFlags&33554432&&ru(e),e=e.sibling}function iu(e,t,n,r,i,a,o){for(var s=!1;t!==null;){if(t.tag===5){var c=t.stateNode;if(a!==null&&Kl<a.length){var l=a[Kl],u=Op(c);(l.view||u.view)&&(s=!0);var d;if(d=!(e.flags&4)){if(u.clip)d=!0;else{d=l.rect;var f=u.rect;d=d.y!==f.y||d.x!==f.x||d.height!==f.height||d.width!==f.width}}d&&(e.flags|=4),u.abs?u=!l.abs:(l=l.rect,u=u.rect,u=l.height!==u.height||l.width!==u.width),u&&(e.flags|=32)}else e.flags|=32;e.flags&4&&Tp(c,Kl===0?n:n+`_`+Kl,i),s&&e.flags&4||(Wl===null&&(Wl=[]),Wl.push(c,Kl===0?r:r+`_`+Kl,t.memoizedProps)),Kl++}else(t.tag!==22||t.memoizedState===null)&&(t.tag===30&&o?e.flags|=t.flags&32:iu(e,t.child,n,r,i,a,o)&&(s=!0));t=t.sibling}return s}function au(e,t){for(e=e.child;e!==null;){if(e.tag===30){var n=e.memoizedProps,r=e.stateNode,i=yi(n,r),a=xi(n.default,n.update);if(t){r=r.clones;var o=r===null?null:r.map(kp)}else o=e.memoizedState,e.memoizedState=null;r=e;var s=e.child;Kl=0,i=iu(r,s,i,i,a,o,!1),e.flags&4&&i&&(t||Nd(e,n.onUpdate))}else e.subtreeFlags&33554432&&au(e,t);e=e.sibling}}var ou=!1,U=!1,su=!1,cu=!1,lu=typeof WeakSet==`function`?WeakSet:Set,uu=null,du=!1,fu=!1,pu=!1,mu=!1;function hu(e,t,n){if(e=e.containerInfo,sp=gh,e=Yr(e),Xr(e)){if(`selectionStart`in e)var r={start:e.selectionStart,end:e.selectionEnd};else a:{r=(r=e.ownerDocument)&&r.defaultView||window;var i=r.getSelection&&r.getSelection();if(i&&i.rangeCount!==0){r=i.anchorNode;var a=i.anchorOffset,o=i.focusNode;i=i.focusOffset;try{r.nodeType,o.nodeType}catch{r=null;break a}var s=0,c=-1,l=-1,u=0,d=0,f=e,p=null;b:for(;;){for(var m;f!==r||a!==0&&f.nodeType!==3||(c=s+a),f!==o||i!==0&&f.nodeType!==3||(l=s+i),f.nodeType===3&&(s+=f.nodeValue.length),(m=f.firstChild)!==null;)p=f,f=m;for(;;){if(f===e)break b;if(p===r&&++u===a&&(c=s),p===o&&++d===i&&(l=s),(m=f.nextSibling)!==null)break;f=p,p=f.parentNode}f=m}r=c===-1||l===-1?null:{start:c,end:l}}else r=null}r||={start:0,end:0}}else r=null;for(cp={focusedElem:e,selectionRange:r},gh=!1,n=(n&335544064)===n,uu=t,t=n?9270:1024;uu!==null;){if(e=uu,n&&(r=e.deletions,r!==null))for(a=0;a<r.length;a++)n&&$l(r[a]);if(e.alternate===null&&e.flags&2)n&&Ul(e),gu(n);else{if(e.tag===22){if(r=e.alternate,e.memoizedState!==null){r!==null&&r.memoizedState===null&&n&&$l(r),gu(n);continue}if(r!==null&&r.memoizedState!==null){n&&Ul(e),gu(n);continue}}r=e.child,(e.subtreeFlags&t)!==0&&r!==null?(r.return=e,uu=r):(n&&eu(e),gu(n))}}Hl=null}function gu(e){for(;uu!==null;){var t=uu,n=e,r=t.alternate,i=t.flags;switch(t.tag){case 0:case 11:case 15:break;case 1:if(i&1024&&r!==null){n=void 0,i=r.memoizedProps,r=r.memoizedState;var a=t.stateNode;try{var o=wc(t.type,i);n=a.getSnapshotBeforeUpdate(o,r),a.__reactInternalSnapshotBeforeUpdate=n}catch(e){Z(t,t.return,e)}}break;case 3:if(i&1024){if(r=t.stateNode.containerInfo,n=r.nodeType,n===9)nm(r);else if(n===1)switch(r.nodeName){case`HEAD`:case`HTML`:case`BODY`:nm(r);break;default:r.textContent=``}}break;case 5:case 26:case 27:case 6:case 4:case 17:break;case 30:n&&r!==null&&(n=yi(r.memoizedProps,r.stateNode),i=t.memoizedProps,i=xi(i.default,i.update),i!==`none`&&ql(r,n,i,r.memoizedState=[],!0));break;default:if(i&1024)throw Error(s(163))}if(r=t.sibling,r!==null){r.return=t.return,uu=r;break}uu=t.return}}function _u(e,t,n){var r=n.flags;switch(n.tag){case 0:case 11:case 15:Iu(e,n),r&4&&Cl(5,n);break;case 1:if(Iu(e,n),r&4){if(e=n.stateNode,t===null)try{e.componentDidMount()}catch(e){Z(n,n.return,e)}else{var i=wc(n.type,t.memoizedProps);t=t.memoizedState;try{e.componentDidUpdate(i,t,e.__reactInternalSnapshotBeforeUpdate)}catch(e){Z(n,n.return,e)}}}r&64&&Tl(n),r&512&&Dl(n,n.return);break;case 3:if(Iu(e,n),r&64&&(e=n.updateQueue,e!==null)){if(t=null,n.child!==null)switch(n.child.tag){case 27:case 5:t=n.child.stateNode;break;case 1:t=n.child.stateNode}try{Eo(e,t)}catch(e){Z(n,n.return,e)}}break;case 27:t===null&&r&4&&Bl(n);case 26:case 5:Iu(e,n),t===null&&r&4&&Pl(n),r&512&&Dl(n,n.return);break;case 12:Iu(e,n);break;case 31:Iu(e,n),r&4&&Tu(e,n);break;case 13:Iu(e,n),r&4&&Eu(e,n),r&64&&(e=n.memoizedState,e!==null&&(e=e.dehydrated,e!==null&&(n=_f.bind(null,n),cm(e,n))));break;case 22:if(r=n.memoizedState!==null||ou,!r){var a=t!==null&&t.memoizedState!==null||U;t=ou,i=U,ou=r,(U=a)&&!i?(r=2,n.subtreeFlags&8772&&(r|=1),Ru(e,n,r)):Iu(e,n),ou=t,U=i}break;case 30:Iu(e,n),r&512&&Dl(n,n.return);break;case 7:r&512&&Dl(n,n.return);default:Iu(e,n)}}function vu(e,t){for(e=e.child;e!==null;)yu(e,t),e=e.sibling}function yu(e,t){switch(e.tag){case 5:case 26:try{var n=e.stateNode;if(t){var r=n.style;typeof r.setProperty==`function`?r.setProperty(`display`,`none`,`important`):r.display=`none`}else{var i=e.stateNode,a=e.memoizedProps.style,o=a!=null&&a.hasOwnProperty(`display`)?a.display:null;i.style.display=o==null||typeof o==`boolean`?``:(``+o).trim()}}catch(t){Z(e,e.return,t)}bu(e,t);break;case 6:try{e.stateNode.nodeValue=t?``:e.memoizedProps,L=!0}catch(t){Z(e,e.return,t)}break;case 18:try{var s=e.stateNode;t?wp(s,!0):wp(e.stateNode,!1)}catch(t){Z(e,e.return,t)}break;case 22:case 23:e.memoizedState===null&&vu(e,t);break;default:vu(e,t)}}function bu(e,t){if(e.subtreeFlags&67108864)for(e=e.child;e!==null;){a:{var n=e,r=t;switch(n.tag){case 4:yu(n,r);break a;case 22:n.memoizedState===null&&bu(n,r);break a;default:bu(n,r)}}e=e.sibling}}function xu(e){var t=e.alternate;t!==null&&(e.alternate=null,xu(t)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(t=e.stateNode,t!==null&&Nt(t)),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}var W=null,Su=!1;function Cu(e,t,n){for(n=n.child;n!==null;)wu(e,t,n),n=n.sibling}function wu(e,t,n){if(Qe&&typeof Qe.onCommitFiberUnmount==`function`)try{Qe.onCommitFiberUnmount(Ze,n)}catch{}switch(n.tag){case 26:U||Ol(n,t),Cu(e,t,n),n.memoizedState?n.memoizedState.count--:n.stateNode&&!U&&(n=n.stateNode,n.parentNode.removeChild(n));break;case 27:U||Ol(n,t),jl(n);var r=W,i=Su;Sp(n.type)&&(W=n.stateNode,Su=!1),Cu(e,t,n),gm(n.stateNode,n.type,n.memoizedProps),W=r,Su=i;break;case 5:U||Ol(n,t),jl(n);case 6:if(n.tag===6&&jl(n),r=W,i=Su,W=null,Cu(e,t,n),W=r,Su=i,W!==null){if(Su)try{(W.nodeType===9?W.body:W.nodeName===`HTML`?W.ownerDocument.body:W).removeChild(n.stateNode),L=!0}catch(e){Z(n,t,e)}else try{W.removeChild(n.stateNode),L=!0}catch(e){Z(n,t,e)}}break;case 18:W!==null&&(Su?(e=W,Cp(e.nodeType===9?e.body:e.nodeName===`HTML`?e.ownerDocument.body:e,n.stateNode),Hh(e)):Cp(W,n.stateNode));break;case 4:r=W,i=Su,W=n.stateNode.containerInfo,Su=!0,Cu(e,t,n),W=r,Su=i;break;case 0:case 11:case 14:case 15:wl(2,n,t),U||wl(4,n,t),Cu(e,t,n);break;case 1:U||(Ol(n,t),r=n.stateNode,typeof r.componentWillUnmount==`function`&&El(n,t,r)),Cu(e,t,n);break;case 21:Cu(e,t,n);break;case 22:U=(r=U)||n.memoizedState!==null,Cu(e,t,n),U=r;break;case 30:Ol(n,t),Cu(e,t,n);break;case 7:U||Ol(n,t),Cu(e,t,n);break;default:Cu(e,t,n)}}function Tu(e,t){if(t.memoizedState===null&&(e=t.alternate,e!==null&&(e=e.memoizedState,e!==null))){e=e.dehydrated;try{Hh(e)}catch(e){Z(t,t.return,e)}}}function Eu(e,t){if(t.memoizedState===null&&(e=t.alternate,e!==null&&(e=e.memoizedState,e!==null&&(e=e.dehydrated,e!==null))))try{Hh(e)}catch(e){Z(t,t.return,e)}}function Du(e){switch(e.tag){case 31:case 13:case 19:var t=e.stateNode;return t===null&&(t=e.stateNode=new lu),t;case 22:return e=e.stateNode,t=e._retryCache,t===null&&(t=e._retryCache=new lu),t;default:throw Error(s(435,e.tag))}}function Ou(e,t){var n=Du(e);t.forEach(function(t){if(!n.has(t)){n.add(t);var r=vf.bind(null,e,t);t.then(r,r)}})}function ku(e,t,n){var r=t.deletions;if(r!==null)for(var i=0;i<r.length;i++){var a=r[i],o=e,c=t,l=c;a:for(;l!==null;){switch(l.tag){case 27:if(Sp(l.type)){W=l.stateNode,Su=!1;break a}break;case 5:W=l.stateNode,Su=!1;break a;case 3:case 4:W=l.stateNode.containerInfo,Su=!0;break a}l=l.return}if(W===null)throw Error(s(160));wu(o,c,a),W=null,Su=!1,o=a.alternate,o!==null&&(o.return=null),a.return=null}if(t.subtreeFlags&13886)for(t=t.child;t!==null;)ju(t,e,n),t=t.sibling}var Au=null;function ju(e,t,n){var r=e.alternate,i=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:if(i&4&&(r=e.updateQueue,r=r===null?null:r.events,r!==null))for(var a=0;a<r.length;a++){var o=r[a];o.ref.impl=o.nextImpl}ku(t,e,n),Mu(e),i&4&&(wl(3,e,e.return),Cl(3,e),wl(5,e,e.return));break;case 1:ku(t,e,n),Mu(e),i&512&&(U||r===null||Ol(r,r.return)),i&64&&ou&&(e=e.updateQueue,e!==null&&(t=e.callbacks,t!==null&&(n=e.shared.hiddenCallbacks,e.shared.hiddenCallbacks=n===null?t:n.concat(t))));break;case 26:if(a=Au,ku(t,e,n),Mu(e),i&512&&(U||r===null||Ol(r,r.return)),i&4){if(i=r===null?null:r.memoizedState,n=e.memoizedState,r===null){if(n===null){if(e.stateNode===null){if(ou)e.stateNode=fp(e.type,e.memoizedProps,t.containerInfo,e);else{a:{t=e.type,n=e.memoizedProps,i=a.ownerDocument||a;b:switch(t){case`title`:r=i.getElementsByTagName(`title`)[0],(!r||r[jt]||r[wt]||r.namespaceURI===`http://www.w3.org/2000/svg`||r.hasAttribute(`itemprop`))&&(r=i.createElement(t),i.head.insertBefore(r,i.querySelector(`head > title`))),np(r,t,n),r[wt]=e,Rt(r),t=r;break a;case`link`:if(a=Gm(`link`,`href`,i).get(t+(n.href||``))){for(o=0;o<a.length;o++)if(r=a[o],r.getAttribute(`href`)===(n.href==null||n.href===``?null:n.href)&&r.getAttribute(`rel`)===(n.rel==null?null:n.rel)&&r.getAttribute(`title`)===(n.title==null?null:n.title)&&r.getAttribute(`crossorigin`)===(n.crossOrigin==null?null:n.crossOrigin)){a.splice(o,1);break b}}r=i.createElement(t),np(r,t,n),i.head.appendChild(r);break;case`meta`:if(a=Gm(`meta`,`content`,i).get(t+(n.content||``))){for(o=0;o<a.length;o++)if(r=a[o],r.getAttribute(`content`)===(n.content==null?null:``+n.content)&&r.getAttribute(`name`)===(n.name==null?null:n.name)&&r.getAttribute(`property`)===(n.property==null?null:n.property)&&r.getAttribute(`http-equiv`)===(n.httpEquiv==null?null:n.httpEquiv)&&r.getAttribute(`charset`)===(n.charSet==null?null:n.charSet)){a.splice(o,1);break b}}r=i.createElement(t),np(r,t,n),i.head.appendChild(r);break;default:throw Error(s(468,t))}r[wt]=e,Rt(r),t=r}e.stateNode=t}}else ou||Km(a,e.type,e.stateNode)}else e.stateNode=Bm(a,n,e.memoizedProps)}else i===n?n===null&&e.stateNode!==null&&Fl(e,e.memoizedProps,r.memoizedProps):(i===null?(t=r.stateNode,t===null||U||t.parentNode.removeChild(t)):i.count--,n===null?ou||Km(a,e.type,e.stateNode):Bm(a,n,e.memoizedProps))}break;case 27:ku(t,e,n),Mu(e),i&512&&(U||r===null||Ol(r,r.return)),r!==null&&i&4&&Fl(e,e.memoizedProps,r.memoizedProps);break;case 5:if(a=su,su=!1,ku(t,e,n),su=a,Mu(e),i&512&&(U||r===null||Ol(r,r.return)),e.flags&32){t=e.stateNode;try{fn(t,``),L=!0}catch(t){Z(e,e.return,t)}}i&4&&e.stateNode!=null&&(t=e.memoizedProps,Fl(e,t,r===null?t:r.memoizedProps)),i&1024&&(cu=!0);break;case 6:if(ku(t,e,n),Mu(e),i&4){if(e.stateNode===null)throw Error(s(162));t=e.memoizedProps,n=e.stateNode;try{n.nodeValue=t,L=!0}catch(t){Z(e,e.return,t)}}break;case 3:if(L=!1,Wm=null,a=Au,Au=bm(t.containerInfo),ku(t,e,n),Au=a,Mu(e),i&4&&r!==null&&r.memoizedState.isDehydrated)try{Hh(t.containerInfo)}catch(t){Z(e,e.return,t)}cu&&(cu=!1,Nu(e)),L=!1;break;case 4:i=su,su=ou,r=Jt(),a=Au,Au=bm(e.stateNode.containerInfo),ku(t,e,n),Mu(e),Au=a,L&&fu&&(pu=!0),L=r,su=i;break;case 12:ku(t,e,n),Mu(e);break;case 31:ku(t,e,n),Mu(e),i&4&&(t=e.updateQueue,t!==null&&(e.updateQueue=null,Ou(e,t)));break;case 13:ku(t,e,n),Mu(e),e.child.flags&8192&&e.memoizedState!==null!=(r!==null&&r.memoizedState!==null)&&(hd=He()),i&4&&(t=e.updateQueue,t!==null&&(e.updateQueue=null,Ou(e,t)));break;case 22:a=e.memoizedState!==null,o=r!==null&&r.memoizedState!==null;var c=ou,l=U,u=su;ou=c||a,su=u||a,U=l||o,ku(t,e,n),U=l,su=u,ou=c,Mu(e),i&8192&&(t=e.stateNode,t._visibility=a?t._visibility&-2:t._visibility|1,!a||r===null||o||ou||U||(t=o||U,n=ou,r=U,ou=a||ou,U=t,Lu(e,2),ou=n,U=r),!a&&su||vu(e,a)),i&4&&(t=e.updateQueue,t!==null&&(n=t.retryQueue,n!==null&&(t.retryQueue=null,Ou(e,n))));break;case 19:ku(t,e,n),Mu(e),i&4&&(t=e.updateQueue,t!==null&&(e.updateQueue=null,Ou(e,t)));break;case 30:i&512&&(U||r===null||Ol(r,r.return)),i=Jt(),a=fu,o=(n&335544064)===n,c=e.memoizedProps,fu=o&&xi(c.default,c.update)!==`none`,ku(t,e,n),Mu(e),o&&r!==null&&L&&(e.flags|=4),fu=a,L=i;break;case 21:break;case 7:i&512&&(U||r===null||Ol(r,r.return)),r&&r.stateNode!==null&&(r.stateNode._fragmentFiber=e);default:ku(t,e,n),Mu(e)}}function Mu(e){var t=e.flags;if(t&2){try{for(var n,r=e.return;r!==null;){if(Il(r)){n=r;break}r=r.return}r=null;for(var i=e.return;i!==null;){if(Nl(i)){var a=i.stateNode;r===null?r=[a]:r.push(a)}if(Ml(i))break;i=i.return}var o=r;if(n==null)throw Error(s(160));switch(n.tag){case 27:var c=n.stateNode;zl(e,Ll(e),c,o);break;case 5:var l=n.stateNode;n.flags&32&&(fn(l,``),n.flags&=-33),zl(e,Ll(e),l,o);break;case 3:case 4:var u=n.stateNode.containerInfo;Rl(e,Ll(e),u,o);break;default:throw Error(s(161))}}catch(t){Z(e,e.return,t)}e.flags&=-3}t&4096&&(e.flags&=-4097)}function Nu(e){if(e.subtreeFlags&1024)for(e=e.child;e!==null;){var t=e;Nu(t),t.tag===5&&t.flags&1024&&(t=t.stateNode,gh=!0,t.reset(),gh=!1),e=e.sibling}}function Pu(e,t){if(t.subtreeFlags&9270)for(t=t.child;t!==null;)Fu(t,e),t=t.sibling;else au(t,!1)}function Fu(e,t){var n=e.alternate;if(n===null)Zl(e,!1);else switch(e.tag){case 3:if(mu=du=!1,Gl(),Pu(t,e),!du&&!pu){if(e=Wl,e!==null)for(var r=0;r<e.length;r+=3){n=e[r];var i=e[r+1];Ep(n,e[r+2]),n=n.ownerDocument.documentElement,n!==null&&n.animate({opacity:[0,0],pointerEvents:[`none`,`none`]},{duration:0,fill:`forwards`,pseudoElement:`::view-transition-group(`+i+`)`})}e=t.containerInfo,e=e.nodeType===9?e.documentElement:e.ownerDocument.documentElement,e!==null&&e.style.viewTransitionName===``&&(e.style.viewTransitionName=`none`,e.animate({opacity:[0,0],pointerEvents:[`none`,`none`]},{duration:0,fill:`forwards`,pseudoElement:`::view-transition-group(root)`}),e.animate({width:[0,0],height:[0,0]},{duration:0,fill:`forwards`,pseudoElement:`::view-transition`})),mu=!0}Wl=null;break;case 5:Pu(t,e);break;case 4:r=du,du=!1,Pu(t,e),du&&(pu=!0),du=r;break;case 22:e.memoizedState===null&&(n.memoizedState===null?Pu(t,e):Zl(e,!1));break;case 30:r=du,i=Gl(),du=!1,Pu(t,e),du&&(e.flags|=4);var a=e.memoizedProps,o=e.stateNode;t=yi(a,o),o=yi(n.memoizedProps,o);var s=xi(a.default,a.update);s===`none`?t=!1:(a=n.memoizedState,n.memoizedState=null,n=e.child,Kl=0,t=iu(e,n,t,o,s,a,!0),Kl!==(a===null?0:a.length)&&(e.flags|=32)),e.flags&4&&t?(Nd(e,e.memoizedProps.onUpdate),Wl=i):i!==null&&(i.push.apply(i,Wl),Wl=i),du=e.flags&32?!0:r;break;default:Pu(t,e)}}function Iu(e,t){if(t.subtreeFlags&8772)for(t=t.child;t!==null;)_u(e,t.alternate,t),t=t.sibling}function Lu(e,t){for(e=e.child;e!==null;){var n=e,r=t;switch(n.tag){case 0:case 11:case 14:case 15:wl(4,n,n.return),Lu(n,r);break;case 1:Ol(n,n.return);var i=n.stateNode;typeof i.componentWillUnmount==`function`&&El(n,n.return,i),Lu(n,r);break;case 27:r&2&&gm(n.stateNode,n.type,n.memoizedProps);case 5:Ol(n,n.return),n.tag!==5&&n.tag!==27||jl(n),Lu(n,r);break;case 6:jl(n);break;case 26:Ol(n,n.return),i=n.stateNode,n.memoizedState!==null||i===null||U||i.parentNode.removeChild(i),Lu(n,r);break;case 22:n.memoizedState===null&&Lu(n,r);break;case 30:Ol(n,n.return),Lu(n,r);break;case 7:Ol(n,n.return);default:Lu(n,r)}e=e.sibling}}function Ru(e,t,n){for(n=t.subtreeFlags&8772?n:n&-2,t=t.child;t!==null;){var r=t.alternate,i=e,a=t,o=a.flags,s=!!(n&1);switch(a.tag){case 0:case 11:case 15:Ru(i,a,n),Cl(4,a);break;case 1:if(Ru(i,a,n),r=a,i=r.stateNode,typeof i.componentDidMount==`function`)try{i.componentDidMount()}catch(e){Z(r,r.return,e)}if(r=a,i=r.updateQueue,i!==null){var c=r.stateNode;try{var l=i.shared.hiddenCallbacks;if(l!==null)for(i.shared.hiddenCallbacks=null,i=0;i<l.length;i++)To(l[i],c)}catch(e){Z(r,r.return,e)}}s&&o&64&&Tl(a),Dl(a,a.return);break;case 27:n&2&&Bl(a);case 5:a.tag!==5&&a.tag!==27||Al(a),Ru(i,a,n),s&&r===null&&o&4&&Pl(a),Dl(a,a.return);break;case 6:Al(a);break;case 26:c=a.stateNode,a.memoizedState!==null||c===null||ou||Km(bm(c.ownerDocument),a.type,c),Ru(i,a,n),s&&r===null&&o&4&&Pl(a),Dl(a,a.return);break;case 12:Ru(i,a,n);break;case 31:Ru(i,a,n),s&&o&4&&Tu(i,a);break;case 13:Ru(i,a,n),s&&o&4&&Eu(i,a);break;case 22:a.memoizedState===null&&Ru(i,a,n),Dl(a,a.return);break;case 30:Ru(i,a,n),Dl(a,a.return);break;case 7:Dl(a,a.return);default:Ru(i,a,n)}t=t.sibling}}function zu(e,t){var n=null;e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(n=e.memoizedState.cachePool.pool),e=null,t.memoizedState!==null&&t.memoizedState.cachePool!==null&&(e=t.memoizedState.cachePool.pool),e!==n&&(e!=null&&e.refCount++,n!=null&&Pa(n))}function Bu(e,t){e=null,t.alternate!==null&&(e=t.alternate.memoizedState.cache),t=t.memoizedState.cache,t!==e&&(t.refCount++,e!=null&&Pa(e))}function Vu(e,t,n,r){var i=(n&335544064)===n;if(t.subtreeFlags&(i?10262:10256))for(t=t.child;t!==null;)Hu(e,t,n,r),t=t.sibling;else i&&ru(t)}function Hu(e,t,n,r){var i=(n&335544064)===n;i&&t.alternate===null&&t.return!==null&&t.return.alternate!==null&&nu(t);var a=t.flags;switch(t.tag){case 0:case 11:case 15:Vu(e,t,n,r),a&2048&&Cl(9,t);break;case 1:Vu(e,t,n,r);break;case 3:Vu(e,t,n,r),i&&mu&&(e=e.containerInfo,e=e.nodeType===9?e.body:e.nodeName===`HTML`?e.ownerDocument.body:e,e.style.viewTransitionName===`root`&&(e.style.viewTransitionName=``),e=e.ownerDocument.documentElement,e!==null&&e.style.viewTransitionName===`none`&&(e.style.viewTransitionName=``)),a&2048&&(a=null,t.alternate!==null&&(a=t.alternate.memoizedState.cache),t=t.memoizedState.cache,t!==a&&(t.refCount++,a!=null&&Pa(a)));break;case 12:if(a&2048){Vu(e,t,n,r),a=t.stateNode;try{var o=t.memoizedProps,s=o.id,c=o.onPostCommit;typeof c==`function`&&c(s,t.alternate===null?`mount`:`update`,a.passiveEffectDuration,-0)}catch(e){Z(t,t.return,e)}}else Vu(e,t,n,r);break;case 31:Vu(e,t,n,r);break;case 13:Vu(e,t,n,r);break;case 23:break;case 22:o=t.stateNode,s=t.alternate,t.memoizedState===null?(i&&s!==null&&s.memoizedState!==null&&nu(t),o._visibility&2?Vu(e,t,n,r):(o._visibility|=2,Uu(e,t,n,r,!!(t.subtreeFlags&10256)||!1))):(i&&s!==null&&s.memoizedState===null&&nu(s),o._visibility&2?Vu(e,t,n,r):Wu(e,t)),a&2048&&zu(s,t);break;case 24:Vu(e,t,n,r),a&2048&&Bu(t.alternate,t);break;case 30:i&&(a=t.alternate,a!==null&&(Yl(a.child,!0),Yl(t.child,!0))),Vu(e,t,n,r);break;default:Vu(e,t,n,r)}}function Uu(e,t,n,r,i){for(i&&=!!(t.subtreeFlags&10256)||!1,t=t.child;t!==null;){var a=e,o=t,s=n,c=r,l=o.flags;switch(o.tag){case 0:case 11:case 15:Uu(a,o,s,c,i),Cl(8,o);break;case 23:break;case 22:var u=o.stateNode;o.memoizedState===null?(u._visibility|=2,Uu(a,o,s,c,i)):u._visibility&2?Uu(a,o,s,c,i):Wu(a,o),i&&l&2048&&zu(o.alternate,o);break;case 24:Uu(a,o,s,c,i),i&&l&2048&&Bu(o.alternate,o);break;default:Uu(a,o,s,c,i)}t=t.sibling}}function Wu(e,t){if(t.subtreeFlags&10256)for(t=t.child;t!==null;){var n=e,r=t,i=r.flags;switch(r.tag){case 22:Wu(n,r),i&2048&&zu(r.alternate,r);break;case 24:Wu(n,r),i&2048&&Bu(r.alternate,r);break;default:Wu(n,r)}t=t.sibling}}var Gu=8192;function Ku(e,t,n){if(e.subtreeFlags&Gu)for(e=e.child;e!==null;)qu(e,t,n),e=e.sibling}function qu(e,t,n){switch(e.tag){case 26:Ku(e,t,n),e.flags&Gu&&(e.memoizedState===null?(e=e.stateNode,(t&335544128)===t&&Zm(n,e)):Qm(n,Au,e.memoizedState,e.memoizedProps));break;case 5:Ku(e,t,n),e.flags&Gu&&(e=e.stateNode,(t&335544128)===t&&Zm(n,e));break;case 3:case 4:var r=Au;Au=bm(e.stateNode.containerInfo),Ku(e,t,n),Au=r;break;case 22:e.memoizedState===null&&(r=e.alternate,r!==null&&r.memoizedState!==null?(r=Gu,Gu=16777216,Ku(e,t,n),Gu=r):Ku(e,t,n));break;case 30:if((e.flags&Gu)!==0&&(r=e.memoizedProps.name,r!=null&&r!==`auto`)){var i=e.stateNode;i.paired=null,Hl===null&&(Hl=/* @__PURE__ */ new Map),Hl.set(r,i)}Ku(e,t,n);break;default:Ku(e,t,n)}}function Ju(e){var t=e.alternate;if(t!==null&&(e=t.child,e!==null)){t.child=null;do t=e.sibling,e.sibling=null,e=t;while(e!==null)}}function Yu(e){var t=e.deletions;if(e.flags&16){if(t!==null)for(var n=0;n<t.length;n++){var r=t[n];uu=r,Qu(r,e)}Ju(e)}if(e.subtreeFlags&10256)for(e=e.child;e!==null;)Xu(e),e=e.sibling}function Xu(e){switch(e.tag){case 0:case 11:case 15:Yu(e),e.flags&2048&&wl(9,e,e.return);break;case 3:Yu(e);break;case 12:Yu(e);break;case 22:var t=e.stateNode;e.memoizedState!==null&&t._visibility&2&&(e.return===null||e.return.tag!==13)?(t._visibility&=-3,Zu(e)):Yu(e);break;default:Yu(e)}}function Zu(e){var t=e.deletions;if(e.flags&16){if(t!==null)for(var n=0;n<t.length;n++){var r=t[n];uu=r,Qu(r,e)}Ju(e)}for(e=e.child;e!==null;){switch(t=e,t.tag){case 0:case 11:case 15:wl(8,t,t.return),Zu(t);break;case 22:n=t.stateNode,n._visibility&2&&(n._visibility&=-3,Zu(t));break;default:Zu(t)}e=e.sibling}}function Qu(e,t){for(;uu!==null;){var n=uu;switch(n.tag){case 0:case 11:case 15:wl(8,n,t);break;case 23:case 22:if(n.memoizedState!==null&&n.memoizedState.cachePool!==null){var r=n.memoizedState.cachePool.pool;r!=null&&r.refCount++}break;case 24:Pa(n.memoizedState.cache)}if(r=n.child,r!==null)r.return=n,uu=r;else a:for(n=e;uu!==null;){r=uu;var i=r.sibling,a=r.return;if(xu(r),r===n){uu=null;break a}if(i!==null){i.return=a,uu=i;break a}uu=a}}}var $u={getCacheForType:function(e){var t=Ea(Ma),n=t.data.get(e);return n===void 0&&(n=e(),t.data.set(e,n)),n},cacheSignal:function(){return Ea(Ma).controller.signal}},ed=typeof WeakMap==`function`?WeakMap:Map,G=0,K=null,q=null,J=0,Y=0,td=null,nd=!1,rd=!1,id=!1,ad=0,od=0,sd=0,cd=0,ld=0,ud=0,dd=0,fd=null,pd=null,md=!1,hd=0,gd=0,_d=1/0,vd=null,yd=null,X=0,bd=null,xd=null,Sd=0,Cd=0,wd=null,Td=null,Ed=null,Dd=null,Od=null,kd=0,Ad=null;function jd(){return G&2&&J!==0?J&-J:N.T===null?xt():Pf()}function Md(){if(ud===0){if(!(J&536870912)||z){var e=at;at<<=1,!(at&3932160)&&(at=262144),ud=e}else ud=536870912}return e=Mo.current,e!==null&&(e.flags|=32),ud}function Nd(e,t){if(t!=null){var n=e.stateNode,r=n.ref;r===null&&(r=n.ref=Pp(yi(e.memoizedProps,n))),Dd===null&&(Dd=[]),Dd.push(t.bind(null,r))}}function Pd(e,t,n){(e===K&&(Y===2||Y===9)||e.cancelPendingCommit!==null)&&(Vd(e,0),Rd(e,J,ud,!1)),mt(e,n),G&2&&e===K||(e===K&&(!(G&2)&&(cd|=n),od===4&&Rd(e,J,ud,!1)),Ef(e))}function Fd(e,t,n){if(G&6)throw Error(s(327));var r=!n&&!(t&127)&&(t&e.expiredLanes)===0||lt(e,t),i=r?Yd(e,t):qd(e,t,!0),a=r;do{if(i===0){rd&&!r&&Rd(e,t,0,!1);break}if(n=e.current.alternate,a&&!Ld(n))i=qd(e,t,!1),a=!1;else{if(i===2){if(a=t,e.errorRecoveryDisabledLanes&a)var o=0;else o=e.pendingLanes&-536870913,o=o===0?o&536870912?536870912:0:o;if(o!==0){t=o;a:{var c=e;i=fd;var l=c.current.memoizedState.isDehydrated;if(l&&(Vd(c,o).flags|=256),o=qd(c,o,!1),o!==2&&o!==6){if(id&&!l){c.errorRecoveryDisabledLanes|=a,cd|=a,i=4;break a}a=pd,pd=i,a!==null&&(pd===null?pd=a:pd.push.apply(pd,a))}i=o}if(a=!1,i!==2)continue}}if(i===1){Vd(e,0),Rd(e,t,0,!0);break}a:{switch(r=e,a=i,a){case 0:case 1:throw Error(s(345));case 4:if((t&4194048)!==t&&(t&62914560)!==t)break;case 6:Rd(r,t,ud,!nd);break a;case 2:pd=null;break;case 3:case 5:break;default:throw Error(s(329))}if((t&62914560)===t&&(i=hd+300-He(),10<i)){if(Rd(r,t,ud,!nd),ct(r,0,!0)!==0)break a;Sd=t,r.timeoutHandle=gp(Id.bind(null,r,n,pd,vd,md,t,ud,cd,dd,nd,a,`Throttled`,-0,0),i);break a}Id(r,n,pd,vd,md,t,ud,cd,dd,nd,a,null,-0,0)}break}}while(1);Ef(e)}function Id(e,t,n,r,i,a,o,s,c,l,u,d,f,p){e.timeoutHandle=-1;var m=t.subtreeFlags,h=(a&335544064)===a;d=null,(h||m&8192||(m&16785408)==16785408)&&(d={stylesheets:null,count:0,imgCount:0,imgBytes:0,suspenseyImages:[],waitingForImages:!0,waitingForViewTransition:!1,unsuspend:bn},Hl=null,qu(t,a,d),h&&(m=d,h=e.containerInfo,h=(h.nodeType===9?h:h.ownerDocument).__reactViewTransition,h!=null&&(m.count++,m.waitingForViewTransition=!0,m=nh.bind(m),h.finished.then(m,m))),m=(a&62914560)===a?hd-He():(a&4194048)===a?gd-He():0,m=eh(d,m),m!==null)?(Sd=a,e.cancelPendingCommit=m(nf.bind(null,e,t,a,n,r,i,o,s,c,l,u,d,null,f,p)),Rd(e,a,o,!l)):nf(e,t,a,n,r,i,o,s,c,l,u,d)}function Ld(e){for(var t=e;;){var n=t.tag;if((n===0||n===11||n===15)&&t.flags&16384&&(n=t.updateQueue,n!==null&&(n=n.stores,n!==null)))for(var r=0;r<n.length;r++){var i=n[r],a=i.getSnapshot;i=i.value;try{if(!Ur(a(),i))return!1}catch{return!1}}if(n=t.child,t.subtreeFlags&16384&&n!==null)n.return=t,t=n;else{if(t===e)break;for(;t.sibling===null;){if(t.return===null||t.return===e)return!0;t=t.return}t.sibling.return=t.return,t=t.sibling}}return!0}function Rd(e,t,n,r){t=ut(e,t),t&=~ld,t&=~cd,e.suspendedLanes|=t,e.pingedLanes&=~t,r&&(e.warmLanes|=t),r=e.expirationTimes;for(var i=t;0<i;){var a=31-et(i),o=1<<a;r[a]=-1,i&=~o}n!==0&&gt(e,n,t)}function zd(){return G&6?!0:(Df(0,!1),!1)}function Bd(){if(q!==null){if(Y===0)var e=q.return;else e=q,va=_a=null,os(e),oo=null,so=0,e=q;for(;e!==null;)Sl(e.alternate,e),e=e.return;q=null}}function Vd(e,t){var n=e.timeoutHandle;return n!==-1&&(e.timeoutHandle=-1,_p(n)),n=e.cancelPendingCommit,n!==null&&(e.cancelPendingCommit=null,n()),Sd=0,Bd(),K=e,q=n=Ii(e.current,null),J=t,Y=0,td=null,nd=!1,rd=lt(e,t),id=!1,dd=ud=ld=cd=sd=od=0,pd=fd=null,md=!1,ad=ut(e,t),Ei(),n}function Hd(e,t){B=null,N.H=gc,t===Xa||t===Qa?(t=io(),Y=3):t===Za?(t=io(),Y=4):Y=t===Pc?8:typeof t==`object`&&t&&typeof t.then==`function`?6:1,td=t,q===null&&(od=1,Oc(e,Wi(t,e.current)))}function Ud(){var e=Mo.current;return e===null?!0:(J&4194048)===J?No===null:(J&62914560)===J||J&536870912?e===No:!1}function Wd(){var e=N.H;return N.H=gc,e===null?gc:e}function Gd(){var e=N.A;return N.A=$u,e}function Kd(){od=4,nd||(J&4194048)!==J&&Mo.current!==null||(rd=!0),!(sd&134217727)&&!(cd&134217727)||K===null||Rd(K,J,ud,!1)}function qd(e,t,n){var r=G;G|=2;var i=Wd(),a=Gd();(K!==e||J!==t)&&(vd=null,Vd(e,t)),t=!1;var o=od;a:do try{if(Y!==0&&q!==null){var s=q,c=td;switch(Y){case 8:Bd(),o=6;break a;case 3:case 2:case 9:case 6:Mo.current===null&&(t=!0);var l=Y;if(Y=0,td=null,$d(e,s,c,l),n&&rd){o=0;break a}break;default:l=Y,Y=0,td=null,$d(e,s,c,l)}}Jd(),o=od;break}catch(t){Hd(e,t)}while(1);return t&&e.shellSuspendCounter++,va=_a=null,G=r,N.H=i,N.A=a,q===null&&(K=null,J=0,Ei()),o}function Jd(){for(;q!==null;)Zd(q)}function Yd(e,t){var n=G;G|=2;var r=Wd(),i=Gd();K!==e||J!==t?(vd=null,_d=He()+500,Vd(e,t)):rd=lt(e,t);a:do try{if(Y!==0&&q!==null){t=q;var a=td;b:switch(Y){case 1:Y=0,td=null,$d(e,t,a,1);break;case 2:case 9:if(eo(a)){Y=0,td=null,Qd(t);break}t=function(){Y!==2&&Y!==9||K!==e||(Y=7),Ef(e)},a.then(t,t);break a;case 3:Y=7;break a;case 4:Y=5;break a;case 7:eo(a)?(Y=0,td=null,Qd(t)):(Y=0,td=null,$d(e,t,a,7));break;case 5:var o=null;switch(q.tag){case 26:o=q.memoizedState;case 5:case 27:var c=q;if(o?Ym(o):c.stateNode.complete){Y=0,td=null;var l=c.sibling;if(l!==null)q=l;else{var u=c.return;u===null?q=null:(q=u,ef(u))}break b}}Y=0,td=null,$d(e,t,a,5);break;case 6:Y=0,td=null,$d(e,t,a,6);break;case 8:Bd(),od=6;break a;default:throw Error(s(462))}}Xd();break}catch(t){Hd(e,t)}while(1);return va=_a=null,N.H=r,N.A=i,G=n,q===null?(K=null,J=0,Ei(),od):0}function Xd(){for(;q!==null&&!Be();)Zd(q)}function Zd(e){var t=ml(e.alternate,e,ad);e.memoizedProps=e.pendingProps,t===null?ef(e):q=t}function Qd(e){var t=e,n=t.alternate;switch(t.tag){case 15:case 0:t=Jc(n,t,t.pendingProps,t.type,void 0,J);break;case 11:t=Jc(n,t,t.pendingProps,t.type.render,t.ref,J);break;case 5:os(t);var r=t;r===aa&&(z?(da(r),r.tag===5&&r.stateNode!=null&&(R=r.stateNode)):(da(r),z=!0));default:Sl(n,t),t=q=Li(t,ad),t=ml(n,t,ad)}e.memoizedProps=e.pendingProps,t===null?ef(e):q=t}function $d(e,t,n,r){va=_a=null,os(t),oo=null,so=0;var i=t.return;try{if(Nc(e,i,t,n,J)){od=1,Oc(e,Wi(n,e.current)),q=null;return}}catch(t){if(i!==null)throw q=i,t;od=1,Oc(e,Wi(n,e.current)),q=null;return}t.flags&32768?(z||r===1?e=!0:rd||J&536870912?e=!1:(nd=e=!0,(r===2||r===9||r===3||r===6)&&(r=Mo.current,r!==null&&r.tag===13&&(r.flags|=16384))),tf(t,e)):ef(t)}function ef(e){var t=e;do{if(t.flags&32768){tf(t,nd);return}e=t.return;var n=bl(t.alternate,t,ad);if(n!==null){q=n;return}if(t=t.sibling,t!==null){q=t;return}q=t=e}while(t!==null);od===0&&(od=5)}function tf(e,t){do{var n=xl(e.alternate,e);if(n!==null){n.flags&=32767,q=n;return}if(n=e.return,n!==null&&(n.flags|=32768,n.subtreeFlags=0,n.deletions=null),!t&&(e=e.sibling,e!==null)){q=e;return}q=e=n}while(e!==null);od=6,q=null}function nf(e,t,n,r,i,a,o,c,l,u,d,f){e.cancelPendingCommit=null;do df();while(X!==0);if(G&6)throw Error(s(327));if(t!==null){if(t===e.current)throw Error(s(177));e===K&&(q=K=null,J=0),xd=t,bd=e,Sd=n,wd=i,Td=r,rf(e,t,n,o,c,l,f)}}function rf(e,t,n,r,i,a,o){var s=t.lanes|t.childLanes;if(Cd=s,s|=Ti,ht(e,n,s,r,i,a),Dd=null,(n&335544064)===n?(Od=La(e),r=10262):(Od=null,r=10256),(t.subtreeFlags&r)!==0||(t.flags&r)!==0?(e.callbackNode=null,e.callbackPriority=0,yf(Ke,function(){return ff(),null})):(e.callbackNode=null,e.callbackPriority=0),Vl=!1,r=!!(t.flags&13878),t.subtreeFlags&13878||r){r=N.T,N.T=null,i=P.p,P.p=2,a=G,G|=4;try{hu(e,t,n)}finally{G=a,P.p=i,N.T=r}}X=1,Vl?Ed=Mp(o,e.containerInfo,Od,sf,cf,of,lf,ff,af,null,null):(sf(),cf(),lf())}function af(e){if(X!==0){var t=bd.onRecoverableError;t(e,{componentStack:null})}}function of(){X===3&&(X=0,Fu(xd,bd),X=4)}function sf(){if(X===1){X=0;var e=bd,t=xd,n=Sd,r=!!(t.flags&13878);if(t.subtreeFlags&13878||r){r=N.T,N.T=null;var i=P.p;P.p=2;var a=G;G|=4;try{fu=pu=!1,ju(t,e,n),n=cp;var o=Yr(e.containerInfo),s=n.focusedElem,c=n.selectionRange;if(o!==s&&s&&s.ownerDocument&&Jr(s.ownerDocument.documentElement,s)){if(c!==null&&Xr(s)){var l=c.start,u=c.end;if(u===void 0&&(u=l),`selectionStart`in s)s.selectionStart=l,s.selectionEnd=Math.min(u,s.value.length);else{var d=s.ownerDocument||document,f=d&&d.defaultView||window;if(f.getSelection){var p=f.getSelection(),m=s.textContent.length,h=Math.min(c.start,m),g=c.end===void 0?h:Math.min(c.end,m);!p.extend&&h>g&&(o=g,g=h,h=o);var _=qr(s,h),v=qr(s,g);if(_&&v&&(p.rangeCount!==1||p.anchorNode!==_.node||p.anchorOffset!==_.offset||p.focusNode!==v.node||p.focusOffset!==v.offset)){var y=d.createRange();y.setStart(_.node,_.offset),p.removeAllRanges(),h>g?(p.addRange(y),p.extend(v.node,v.offset)):(y.setEnd(v.node,v.offset),p.addRange(y))}}}}for(d=[],p=s;p=p.parentNode;)p.nodeType===1&&d.push({element:p,left:p.scrollLeft,top:p.scrollTop});for(typeof s.focus==`function`&&s.focus(),s=0;s<d.length;s++){var b=d[s];b.element.scrollLeft=b.left,b.element.scrollTop=b.top}}gh=!!sp,cp=sp=null}finally{G=a,P.p=i,N.T=r}}e.current=t,X=2}}function cf(){if(X===2){X=0;var e=bd,t=xd,n=!!(t.flags&8772);if(t.subtreeFlags&8772||n){n=N.T,N.T=null;var r=P.p;P.p=2;var i=G;G|=4;try{_u(e,t.alternate,t)}finally{G=i,P.p=r,N.T=n}}X=3}}function lf(){if(X===4||X===3){X=0;var e=Ed;Ed=null,Ve();var t=bd,n=xd,r=Sd,i=Td,a=(r&335544064)===r?10262:10256;if((n.subtreeFlags&a)!==0||(n.flags&a)!==0?X=5:(X=0,xd=bd=null,uf(t,t.pendingLanes)),a=t.pendingLanes,a===0&&(yd=null),bt(r),n=n.stateNode,Qe&&typeof Qe.onCommitFiberRoot==`function`)try{Qe.onCommitFiberRoot(Ze,n,void 0,(n.current.flags&128)==128)}catch{}if(i!==null){n=N.T,a=P.p,P.p=2,N.T=null;try{for(var o=t.onRecoverableError,s=0;s<i.length;s++){var c=i[s];o(c.value,{componentStack:c.stack})}}finally{N.T=n,P.p=a}}if(i=Dd,o=Od,Od=null,i!==null&&(Dd=null,o===null&&(o=[]),e!==null))for(c=0;c<i.length;c++)n=(0,i[c])(o),n!==void 0&&e.finished.finally(n);Sd&3&&df(),Ef(t),a=t.pendingLanes,r&261930&&a&42?t===Ad?kd++:(kd=0,Ad=t):(kd=0,Ad=null),Df(0,!1)}}function uf(e,t){(e.pooledCacheLanes&=t)===0&&(t=e.pooledCache,t!=null&&(e.pooledCache=null,Pa(t)))}function df(){return Ed!==null&&(Ed.skipTransition(),Ed=null),sf(),cf(),lf(),ff()}function ff(){if(X!==5)return!1;var e=bd,t=Cd;Cd=0;var n=bt(Sd),r=N.T,i=P.p;try{P.p=32>n?32:n,N.T=null,n=wd,wd=null;var a=bd,o=Sd;if(X=0,xd=bd=null,Sd=0,G&6)throw Error(s(331));var c=G;if(G|=4,Xu(a.current),Hu(a,a.current,o,n),G=c,Df(0,!1),Qe&&typeof Qe.onPostCommitFiberRoot==`function`)try{Qe.onPostCommitFiberRoot(Ze,a)}catch{}return!0}finally{P.p=i,N.T=r,uf(e,t)}}function pf(e,t,n){t=Wi(n,t),t=Ac(e.stateNode,t,2),e=yo(e,t,2),e!==null&&(mt(e,2),Ef(e))}function Z(e,t,n){if(e.tag===3)pf(e,e,n);else for(;t!==null;){if(t.tag===3){pf(t,e,n);break}if(t.tag===1){var r=t.stateNode;if(typeof t.type.getDerivedStateFromError==`function`||typeof r.componentDidCatch==`function`&&(yd===null||!yd.has(r))){e=Wi(n,e),n=jc(2),r=yo(t,n,2),r!==null&&(Mc(n,r,t,e),mt(r,2),Ef(r));break}}t=t.return}}function mf(e,t,n){var r=e.pingCache;if(r===null){r=e.pingCache=new ed;var i=/* @__PURE__ */ new Set;r.set(t,i)}else i=r.get(t),i===void 0&&(i=/* @__PURE__ */ new Set,r.set(t,i));i.has(n)||(id=!0,i.add(n),e=hf.bind(null,e,t,n),t.then(e,e))}function hf(e,t,n){var r=e.pingCache;r!==null&&r.delete(t),e.pingedLanes|=e.suspendedLanes&n,e.warmLanes&=~n,K===e&&(J&n)===n&&(od===4||od===3&&(J&62914560)===J&&300>He()-hd?G&2?ld|=n:Vd(e,0):ld|=n,dd===J&&(dd=0)),Ef(e)}function gf(e,t){t===0&&(t=ft()),e=ki(e,t),e!==null&&(mt(e,t),Ef(e))}function _f(e){var t=e.memoizedState,n=0;t!==null&&(n=t.retryLane),gf(e,n)}function vf(e,t){var n=0;switch(e.tag){case 31:case 13:var r=e.stateNode,i=e.memoizedState;i!==null&&(n=i.retryLane);break;case 19:r=e.stateNode;break;case 22:r=e.stateNode._retryCache;break;default:throw Error(s(314))}r!==null&&r.delete(t),gf(e,n)}function yf(e,t){return Re(e,t)}var bf=null,xf=null,Sf=!1,Cf=!1,wf=!1,Tf=0;function Ef(e){e!==xf&&e.next===null&&(xf===null?bf=xf=e:xf=xf.next=e),Cf=!0,Sf||(Sf=!0,Nf())}function Df(e,t){if(!wf&&Cf){wf=!0;do for(var n=!1,r=bf;r!==null;){if(!t){if(e!==0){var i=r.pendingLanes;if(i===0)var a=0;else{var o=r.suspendedLanes,s=r.pingedLanes;a=(1<<31-et(42|e)+1)-1,a&=i&~(o&~s),a=a&201326741?a&201326741|1:a?a|2:0}a!==0&&(n=!0,Mf(r,a))}else a=J,a=ct(r,r===K?a:0,r.cancelPendingCommit!==null||r.timeoutHandle!==-1),!(a&3)||lt(r,a)||(n=!0,Mf(r,a))}r=r.next}while(n);wf=!1}}function Of(){kf()}function kf(){Cf=Sf=!1;var e=0;Tf!==0&&hp()&&(e=Tf);for(var t=He(),n=null,r=bf;r!==null;){var i=r.next,a=Af(r,t);a===0?(r.next=null,n===null?bf=i:n.next=i,i===null&&(xf=n)):(n=r,(e!==0||a&3)&&(Cf=!0)),r=i}X!==0&&X!==5||Df(e,!1),Tf!==0&&(Tf=0)}function Af(e,t){for(var n=e.suspendedLanes,r=e.pingedLanes,i=e.expirationTimes,a=e.pendingLanes&-62914561;0<a;){var o=31-et(a),s=1<<o,c=i[o];c===-1?((s&n)===0||(s&r)!==0)&&(i[o]=dt(s,t)):c<=t&&(e.expiredLanes|=s),a&=~s}if(t=K,n=J,n=ct(e,e===t?n:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),r=e.callbackNode,n===0||e===t&&(Y===2||Y===9)||e.cancelPendingCommit!==null)return r!==null&&r!==null&&ze(r),e.callbackNode=null,e.callbackPriority=0;if(!(n&3)||lt(e,n)){if(t=n&-n,t===e.callbackPriority)return t;switch(r!==null&&ze(r),bt(n)){case 2:case 8:n=Ge;break;case 32:n=Ke;break;case 268435456:n=Je;break;default:n=Ke}return r=jf.bind(null,e),n=Re(n,r),e.callbackPriority=t,e.callbackNode=n,t}return r!==null&&r!==null&&ze(r),e.callbackPriority=2,e.callbackNode=null,2}function jf(e,t){if(X!==0&&X!==5)return e.callbackNode=null,e.callbackPriority=0,null;var n=e.callbackNode;if(df()&&e.callbackNode!==n)return null;var r=J;return r=ct(e,e===K?r:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),r===0?null:(Fd(e,r,t),Af(e,He()),e.callbackNode!=null&&e.callbackNode===n?jf.bind(null,e):null)}function Mf(e,t){if(df())return null;Fd(e,t,!0)}function Nf(){bp(function(){G&6?Re(We,Of):kf()})}function Pf(){if(Tf===0){var e=Ba;e===0&&(e=it,it<<=1,!(it&261888)&&(it=256)),Tf=e}return Tf}function Ff(e){return e==null||typeof e==`symbol`||typeof e==`boolean`?null:typeof e==`function`?e:yn(e)}function If(e,t,n,r,i){if(t===`submit`&&n&&n.stateNode===i){var a=Ff((i[Tt]||null).action),o=r.submitter;o&&(t=(t=o[Tt]||null)?Ff(t.formAction):o.getAttribute(`formAction`),t!==null&&(a=t,o=null));var s=new Vn(`action`,`action`,null,r,i);e.push({event:s,listeners:[{instance:null,listener:function(){if(r.defaultPrevented){if(Tf!==0){var e=new FormData(i,o);nc(n,{pending:!0,data:e,method:i.method,action:a},null,e)}}else typeof a==`function`&&(s.preventDefault(),e=new FormData(i,o),nc(n,{pending:!0,data:e,method:i.method,action:a},a,e))},currentTarget:i}]})}}for(var Lf=0;Lf<gi.length;Lf++){var Rf=gi[Lf];_i(Rf.toLowerCase(),`on`+(Rf[0].toUpperCase()+Rf.slice(1)))}_i(ci,`onAnimationEnd`),_i(li,`onAnimationIteration`),_i(ui,`onAnimationStart`),_i(`dblclick`,`onDoubleClick`),_i(`focusin`,`onFocus`),_i(`focusout`,`onBlur`),_i(di,`onTransitionRun`),_i(fi,`onTransitionStart`),_i(pi,`onTransitionCancel`),_i(mi,`onTransitionEnd`),Ut(`onMouseEnter`,[`mouseout`,`mouseover`]),Ut(`onMouseLeave`,[`mouseout`,`mouseover`]),Ut(`onPointerEnter`,[`pointerout`,`pointerover`]),Ut(`onPointerLeave`,[`pointerout`,`pointerover`]),Ht(`onChange`,`change click focusin focusout input keydown keyup selectionchange`.split(` `)),Ht(`onSelect`,`focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange`.split(` `)),Ht(`onBeforeInput`,[`compositionend`,`keypress`,`textInput`,`paste`]),Ht(`onCompositionEnd`,`compositionend focusout keydown keypress keyup mousedown`.split(` `)),Ht(`onCompositionStart`,`compositionstart focusout keydown keypress keyup mousedown`.split(` `)),Ht(`onCompositionUpdate`,`compositionupdate focusout keydown keypress keyup mousedown`.split(` `));var zf=`abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting`.split(` `),Bf=new Set(`beforetoggle cancel close invalid load scroll scrollend toggle`.split(` `).concat(zf));function Vf(e,t){t=!!(t&4);for(var n=0;n<e.length;n++){var r=e[n],i=r.event;r=r.listeners;a:{var a=void 0;if(t)for(var o=r.length-1;0<=o;o--){var s=r[o],c=s.instance,l=s.currentTarget;if(s=s.listener,c!==a&&i.isPropagationStopped())break a;a=s,i.currentTarget=l;try{a(i)}catch(e){Si(e)}i.currentTarget=null,a=c}else for(o=0;o<r.length;o++){if(s=r[o],c=s.instance,l=s.currentTarget,s=s.listener,c!==a&&i.isPropagationStopped())break a;a=s,i.currentTarget=l;try{a(i)}catch(e){Si(e)}i.currentTarget=null,a=c}}}}function Q(e,t){var n=t[Dt];n===void 0&&(n=t[Dt]=/* @__PURE__ */ new Set);var r=e+`__bubble`;n.has(r)||(Gf(t,e,2,!1),n.add(r))}function Hf(e,t,n){var r=0;t&&(r|=4),Gf(n,e,r,t)}var Uf=`_reactListening`+Math.random().toString(36).slice(2);function Wf(e){if(!e[Uf]){e[Uf]=!0,Bt.forEach(function(t){t!==`selectionchange`&&(Bf.has(t)||Hf(t,!1,e),Hf(t,!0,e))});var t=e.nodeType===9?e:e.ownerDocument;t===null||t[Uf]||(t[Uf]=!0,Hf(`selectionchange`,!1,t))}}function Gf(e,t,n,r){switch(Ch(t)){case 2:var i=_h;break;case 8:i=vh;break;default:i=yh}n=i.bind(null,t,n,e),i=void 0,!An||t!==`touchstart`&&t!==`touchmove`&&t!==`wheel`||(i=!0),r?i===void 0?e.addEventListener(t,n,!0):e.addEventListener(t,n,{capture:!0,passive:i}):i===void 0?e.addEventListener(t,n,!1):e.addEventListener(t,n,{passive:i})}function Kf(e,t,n,r,i){var a=r;if(!(t&1)&&!(t&2)&&r!==null)a:for(;;){if(r===null)return;var o=r.tag;if(o===3||o===4){var s=r.stateNode.containerInfo;if(s===i)break;if(o===4)for(o=r.return;o!==null;){var c=o.tag;if((c===3||c===4)&&o.stateNode.containerInfo===i)return;o=o.return}for(;s!==null;){if(o=Pt(s),o===null)return;if(c=o.tag,c===5||c===6||c===26||c===27){r=a=o;continue a}s=s.parentNode}}r=r.return}Dn(function(){var r=a,i=Sn(n),o=[];a:{var s=hi.get(e);if(s!==void 0){var c=Vn,u=e;switch(e){case`keypress`:if(In(n)===0)break a;case`keydown`:case`keyup`:c=ar;break;case`focusin`:u=`focus`,c=Xn;break;case`focusout`:u=`blur`,c=Xn;break;case`beforeblur`:case`afterblur`:c=Xn;break;case`click`:if(n.button===2)break a;case`auxclick`:case`dblclick`:case`mousedown`:case`mousemove`:case`mouseup`:case`mouseout`:case`mouseover`:case`contextmenu`:c=Jn;break;case`drag`:case`dragend`:case`dragenter`:case`dragexit`:case`dragleave`:case`dragover`:case`dragstart`:case`drop`:c=Yn;break;case`touchcancel`:case`touchend`:case`touchmove`:case`touchstart`:c=cr;break;case ci:case li:case ui:c=Zn;break;case mi:c=lr;break;case`scroll`:case`scrollend`:c=Un;break;case`wheel`:c=ur;break;case`copy`:case`cut`:case`paste`:c=Qn;break;case`gotpointercapture`:case`lostpointercapture`:case`pointercancel`:case`pointerdown`:case`pointermove`:case`pointerout`:case`pointerover`:case`pointerup`:c=or;break;case`submit`:c=sr;break;case`toggle`:case`beforetoggle`:c=dr}var d=!!(t&4),f=!d&&(e===`scroll`||e===`scrollend`),p=d?s===null?null:s+`Capture`:s;d=[];for(var m=r,h;m!==null;){var g=m;if(h=g.stateNode,g=g.tag,g!==5&&g!==26&&g!==27||h===null||p===null||(g=On(m,p),g!=null&&d.push(qf(m,g,h))),f)break;m=m.return}0<d.length&&(s=new c(s,u,null,n,i),o.push({event:s,listeners:d}))}}if(!(t&7)){a:{if(c=e===`mouseover`||e===`pointerover`,s=e===`mouseout`||e===`pointerout`,c&&n!==xn&&(u=n.relatedTarget||n.fromElement)&&(Pt(u)||u[Et]))break a;(s||c)&&(u=i.window===i?i:(c=i.ownerDocument)?c.defaultView||c.parentWindow:window,s?(c=n.relatedTarget||n.toElement,s=r,c=c?Pt(c):null,c!==null&&(f=l(c),d=c.tag,c!==f||d!==5&&d!==27&&d!==6)&&(c=null)):(s=null,c=r),s!==c&&(d=Jn,g=`onMouseLeave`,p=`onMouseEnter`,m=`mouse`,(e===`pointerout`||e===`pointerover`)&&(d=or,g=`onPointerLeave`,p=`onPointerEnter`,m=`pointer`),f=s==null?u:It(s),h=c==null?u:It(c),u=new d(g,m+`leave`,s,n,i),u.target=f,u.relatedTarget=h,g=null,Pt(i)===r&&(d=new d(p,m+`enter`,c,n,i),d.target=h,d.relatedTarget=f,g=d),f=g,d=s&&c?E(s,c,Yf):null,s!==null&&Xf(o,u,s,d,!1),c!==null&&f!==null&&Xf(o,f,c,d,!0)))}a:{if(s=r?It(r):window,c=s.nodeName&&s.nodeName.toLowerCase(),c===`select`||c===`input`&&s.type===`file`)var _=jr;else if(Tr(s)){if(Mr)_=Vr;else{_=zr;var v=Rr}}else c=s.nodeName,!c||c.toLowerCase()!==`input`||s.type!==`checkbox`&&s.type!==`radio`?r&&gn(r.elementType)&&(_=jr):_=Br;if(_&&=_(e,r)){Er(o,_,n,i);break a}v&&v(e,s,r)}switch(v=r?It(r):window,e){case`focusin`:(Tr(v)||v.contentEditable===`true`)&&(Qr=v,$r=r,ei=null);break;case`focusout`:ei=$r=Qr=null;break;case`mousedown`:ti=!0;break;case`contextmenu`:case`mouseup`:case`dragend`:ti=!1,ni(o,n,i);break;case`selectionchange`:if(Zr)break;case`keydown`:case`keyup`:ni(o,n,i)}var y;if(pr)b:{switch(e){case`compositionstart`:var b=`onCompositionStart`;break b;case`compositionend`:b=`onCompositionEnd`;break b;case`compositionupdate`:b=`onCompositionUpdate`;break b}b=void 0}else xr?yr(e,n)&&(b=`onCompositionEnd`):e===`keydown`&&n.keyCode===229&&(b=`onCompositionStart`);b&&(gr&&n.locale!==`ko`&&(xr||b!==`onCompositionStart`?b===`onCompositionEnd`&&xr&&(y=Fn()):(Mn=i,Nn=`value`in Mn?Mn.value:Mn.textContent,xr=!0)),v=Jf(r,b),0<v.length&&(b=new $n(b,e,null,n,i),o.push({event:b,listeners:v}),y?b.data=y:(y=br(n),y!==null&&(b.data=y)))),(y=hr?Sr(e,n):Cr(e,n))&&(b=Jf(r,`onBeforeInput`),0<b.length&&(v=new $n(`onBeforeInput`,`beforeinput`,null,n,i),o.push({event:v,listeners:b}),v.data=y)),If(o,e,r,n,i)}Vf(o,t)})}function qf(e,t,n){return{instance:e,listener:t,currentTarget:n}}function Jf(e,t){for(var n=t+`Capture`,r=[];e!==null;){var i=e,a=i.stateNode;if(i=i.tag,i!==5&&i!==26&&i!==27||a===null||(i=On(e,n),i!=null&&r.unshift(qf(e,i,a)),i=On(e,t),i!=null&&r.push(qf(e,i,a))),e.tag===3)return r;e=e.return}return[]}function Yf(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5&&e.tag!==27);return e||null}function Xf(e,t,n,r,i){for(var a=t._reactName,o=[];n!==null&&n!==r;){var s=n,c=s.alternate,l=s.stateNode;if(s=s.tag,c!==null&&c===r)break;s!==5&&s!==26&&s!==27||l===null||(c=l,i?(l=On(n,a),l!=null&&o.unshift(qf(n,l,c))):i||(l=On(n,a),l!=null&&o.push(qf(n,l,c)))),n=n.return}o.length!==0&&e.push({event:t,listeners:o})}var Zf=/\r\n?/g,Qf=/\u0000|\uFFFD/g;function $f(e){return(typeof e==`string`?e:``+e).replace(Zf,`
`).replace(Qf,``)}function ep(e,t){return t=$f(t),$f(e)===t}function $(e,t,n,r,i,a){switch(n){case`children`:if(typeof r==`string`)t===`body`||t===`textarea`&&r===``||fn(e,r);else if(typeof r==`number`||typeof r==`bigint`)t!==`body`&&fn(e,``+r);else return;break;case`className`:Xt(e,`class`,r);break;case`tabIndex`:Xt(e,`tabindex`,r);break;case`dir`:case`role`:case`viewBox`:case`width`:case`height`:Xt(e,n,r);break;case`style`:hn(e,r,a);return;case`data`:if(t!==`object`){Xt(e,`data`,r);break}case`src`:case`href`:if(r===``&&(t!==`a`||n!==`href`)||r==null||typeof r==`function`||typeof r==`symbol`||typeof r==`boolean`){e.removeAttribute(n);break}r=yn(r),e.setAttribute(n,r);break;case`action`:case`formAction`:if(typeof r==`function`){e.setAttribute(n,`javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')`);break}if(typeof a==`function`&&(n===`formAction`?(t!==`input`&&$(e,t,`name`,i.name,i,null),$(e,t,`formEncType`,i.formEncType,i,null),$(e,t,`formMethod`,i.formMethod,i,null),$(e,t,`formTarget`,i.formTarget,i,null)):($(e,t,`encType`,i.encType,i,null),$(e,t,`method`,i.method,i,null),$(e,t,`target`,i.target,i,null))),r==null||typeof r==`symbol`||typeof r==`boolean`){e.removeAttribute(n);break}r=yn(r),e.setAttribute(n,r);break;case`onClick`:r!=null&&(e.onclick=bn);return;case`onScroll`:r!=null&&Q(`scroll`,e);return;case`onScrollEnd`:r!=null&&Q(`scrollend`,e);return;case`dangerouslySetInnerHTML`:if(r!=null){if(typeof r!=`object`||!(`__html`in r))throw Error(s(61));if(n=r.__html,n!=null){if(i.children!=null)throw Error(s(60));a?.__html!==n&&(e.innerHTML=n)}}break;case`multiple`:e.multiple=r&&typeof r!=`function`&&typeof r!=`symbol`;break;case`muted`:e.muted=r&&typeof r!=`function`&&typeof r!=`symbol`;break;case`suppressContentEditableWarning`:case`suppressHydrationWarning`:case`defaultValue`:case`defaultChecked`:case`innerHTML`:case`ref`:break;case`autoFocus`:break;case`xlinkHref`:if(r==null||typeof r==`function`||typeof r==`boolean`||typeof r==`symbol`){e.removeAttribute(`xlink:href`);break}n=yn(r),e.setAttributeNS(`http://www.w3.org/1999/xlink`,`xlink:href`,n);break;case`contentEditable`:case`spellCheck`:case`draggable`:case`value`:case`autoReverse`:case`externalResourcesRequired`:case`focusable`:case`preserveAlpha`:r!=null&&typeof r!=`function`&&typeof r!=`symbol`?e.setAttribute(n,r):e.removeAttribute(n);break;case`inert`:case`allowFullScreen`:case`async`:case`autoPlay`:case`controls`:case`credentialless`:case`default`:case`defer`:case`disabled`:case`disablePictureInPicture`:case`disableRemotePlayback`:case`formNoValidate`:case`hidden`:case`loop`:case`noModule`:case`noValidate`:case`open`:case`playsInline`:case`readOnly`:case`required`:case`reversed`:case`scoped`:case`seamless`:case`itemScope`:r&&typeof r!=`function`&&typeof r!=`symbol`?e.setAttribute(n,``):e.removeAttribute(n);break;case`capture`:case`download`:!0===r?e.setAttribute(n,``):!1!==r&&r!=null&&typeof r!=`function`&&typeof r!=`symbol`?e.setAttribute(n,r):e.removeAttribute(n);break;case`cols`:case`rows`:case`size`:case`span`:r!=null&&typeof r!=`function`&&typeof r!=`symbol`&&!isNaN(r)&&1<=r?e.setAttribute(n,r):e.removeAttribute(n);break;case`rowSpan`:case`start`:r==null||typeof r==`function`||typeof r==`symbol`||isNaN(r)?e.removeAttribute(n):e.setAttribute(n,r);break;case`popover`:Q(`beforetoggle`,e),Q(`toggle`,e),Yt(e,`popover`,r);break;case`xlinkActuate`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:actuate`,r);break;case`xlinkArcrole`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:arcrole`,r);break;case`xlinkRole`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:role`,r);break;case`xlinkShow`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:show`,r);break;case`xlinkTitle`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:title`,r);break;case`xlinkType`:Zt(e,`http://www.w3.org/1999/xlink`,`xlink:type`,r);break;case`xmlBase`:Zt(e,`http://www.w3.org/XML/1998/namespace`,`xml:base`,r);break;case`xmlLang`:Zt(e,`http://www.w3.org/XML/1998/namespace`,`xml:lang`,r);break;case`xmlSpace`:Zt(e,`http://www.w3.org/XML/1998/namespace`,`xml:space`,r);break;case`is`:Yt(e,`is`,r);break;case`innerText`:case`textContent`:return;default:if(!(2<n.length)||n[0]!==`o`&&n[0]!==`O`||n[1]!==`n`&&n[1]!==`N`)n=_n.get(n)||n,Yt(e,n,r);else return}L=!0}function tp(e,t,n,r,i,a){switch(n){case`style`:hn(e,r,a);return;case`dangerouslySetInnerHTML`:if(r!=null){if(typeof r!=`object`||!(`__html`in r))throw Error(s(61));if(n=r.__html,n!=null){if(i.children!=null)throw Error(s(60));a?.__html!==n&&(e.innerHTML=n)}}break;case`children`:if(typeof r==`string`)fn(e,r);else if(typeof r==`number`||typeof r==`bigint`)fn(e,``+r);else return;break;case`onScroll`:r!=null&&Q(`scroll`,e);return;case`onScrollEnd`:r!=null&&Q(`scrollend`,e);return;case`onClick`:r!=null&&(e.onclick=bn);return;case`suppressContentEditableWarning`:case`suppressHydrationWarning`:case`innerHTML`:case`ref`:return;case`innerText`:case`textContent`:return;default:if(!Vt.hasOwnProperty(n))a:{if(n[0]===`o`&&n[1]===`n`&&(i=n.endsWith(`Capture`),a=n.slice(2,i?n.length-7:void 0),t=e[Tt]||null,t=t==null?null:t[n],typeof t==`function`&&e.removeEventListener(a,t,i),typeof r==`function`)){typeof t!=`function`&&t!==null&&(n in e?e[n]=null:e.hasAttribute(n)&&e.removeAttribute(n)),e.addEventListener(a,r,i);break a}L=!0,n in e?e[n]=r:!0===r?e.setAttribute(n,``):Yt(e,n,r)}return}L=!0}function np(e,t,n){switch(t){case`div`:case`span`:case`svg`:case`path`:case`a`:case`g`:case`p`:case`li`:break;case`img`:Q(`error`,e),Q(`load`,e);var r=!1,i=!1,a;for(a in n)if(n.hasOwnProperty(a)){var o=n[a];if(o!=null)switch(a){case`src`:r=!0;break;case`srcSet`:i=!0;break;case`children`:case`dangerouslySetInnerHTML`:throw Error(s(137,t));default:$(e,t,a,o,n,null)}}i&&$(e,t,`srcSet`,n.srcSet,n,null),r&&$(e,t,`src`,n.src,n,null);return;case`input`:Q(`invalid`,e);var c=a=o=i=null,l=null,u=null;for(r in n)if(n.hasOwnProperty(r)){var d=n[r];if(d!=null)switch(r){case`name`:i=d;break;case`type`:o=d;break;case`checked`:l=d;break;case`defaultChecked`:u=d;break;case`value`:a=d;break;case`defaultValue`:c=d;break;case`children`:case`dangerouslySetInnerHTML`:if(d!=null)throw Error(s(137,t));break;default:$(e,t,r,d,n,null)}}sn(e,a,c,l,u,o,i,!1);return;case`select`:for(i in Q(`invalid`,e),r=o=a=null,n)if(n.hasOwnProperty(i)&&(c=n[i],c!=null))switch(i){case`value`:a=c;break;case`defaultValue`:o=c;break;case`multiple`:r=c;default:$(e,t,i,c,n,null)}t=a,n=o,e.multiple=!!r,t==null?n!=null&&ln(e,!!r,n,!0):ln(e,!!r,t,!1);return;case`textarea`:for(o in Q(`invalid`,e),a=i=r=null,n)if(n.hasOwnProperty(o)&&(c=n[o],c!=null))switch(o){case`value`:r=c;break;case`defaultValue`:i=c;break;case`children`:a=c;break;case`dangerouslySetInnerHTML`:if(c!=null)throw Error(s(91));break;default:$(e,t,o,c,n,null)}dn(e,r,i,a);return;case`option`:for(l in n)if(n.hasOwnProperty(l)&&(r=n[l],r!=null))switch(l){case`selected`:e.selected=r&&typeof r!=`function`&&typeof r!=`symbol`;break;default:$(e,t,l,r,n,null)}return;case`dialog`:Q(`beforetoggle`,e),Q(`toggle`,e),Q(`cancel`,e),Q(`close`,e);break;case`iframe`:case`object`:Q(`load`,e);break;case`video`:case`audio`:for(r=0;r<zf.length;r++)Q(zf[r],e);break;case`image`:Q(`error`,e),Q(`load`,e);break;case`details`:Q(`toggle`,e);break;case`embed`:case`source`:case`link`:Q(`error`,e),Q(`load`,e);case`area`:case`base`:case`br`:case`col`:case`hr`:case`keygen`:case`meta`:case`param`:case`track`:case`wbr`:case`menuitem`:for(u in n)if(n.hasOwnProperty(u)&&(r=n[u],r!=null))switch(u){case`children`:case`dangerouslySetInnerHTML`:throw Error(s(137,t));default:$(e,t,u,r,n,null)}return;default:if(gn(t)){for(d in n)n.hasOwnProperty(d)&&(r=n[d],r!==void 0&&tp(e,t,d,r,n,void 0));return}}for(c in n)n.hasOwnProperty(c)&&(r=n[c],r!=null&&$(e,t,c,r,n,null))}var rp={};function ip(e,t,n,r){switch(t){case`div`:case`span`:case`svg`:case`path`:case`a`:case`g`:case`p`:case`li`:break;case`input`:var i=null,a=null,o=null,c=null,l=null,u=null,d=null;for(m in n){var f=n[m];if(n.hasOwnProperty(m)&&f!=null)switch(m){case`checked`:break;case`value`:break;case`defaultValue`:l=f;default:r.hasOwnProperty(m)||$(e,t,m,null,r,f)}}for(var p in r){var m=r[p];if(f=n[p],r.hasOwnProperty(p)&&(m!=null||f!=null))switch(p){case`type`:m!==f&&(L=!0),a=m;break;case`name`:m!==f&&(L=!0),i=m;break;case`checked`:m!==f&&(L=!0),u=m;break;case`defaultChecked`:m!==f&&(L=!0),d=m;break;case`value`:m!==f&&(L=!0),o=m;break;case`defaultValue`:m!==f&&(L=!0),c=m;break;case`children`:case`dangerouslySetInnerHTML`:if(m!=null)throw Error(s(137,t));break;default:m!==f&&$(e,t,p,m,r,f)}}on(e,o,c,l,u,d,a,i);return;case`select`:for(a in m=o=c=p=null,n)if(l=n[a],n.hasOwnProperty(a)&&l!=null)switch(a){case`value`:break;case`multiple`:m=l;default:r.hasOwnProperty(a)||$(e,t,a,null,r,l)}for(i in r)if(a=r[i],l=n[i],r.hasOwnProperty(i)&&(a!=null||l!=null))switch(i){case`value`:a!==l&&(L=!0),p=a;break;case`defaultValue`:a!==l&&(L=!0),c=a;break;case`multiple`:a!==l&&(L=!0),o=a;default:a!==l&&$(e,t,i,a,r,l)}t=c,n=o,r=m,p==null?!!r!=!!n&&(t==null?ln(e,!!n,n?[]:``,!1):ln(e,!!n,t,!0)):ln(e,!!n,p,!1);return;case`textarea`:for(c in m=p=null,n)if(i=n[c],n.hasOwnProperty(c)&&i!=null&&!r.hasOwnProperty(c))switch(c){case`value`:break;case`children`:break;default:$(e,t,c,null,r,i)}for(o in r)if(i=r[o],a=n[o],r.hasOwnProperty(o)&&(i!=null||a!=null))switch(o){case`value`:i!==a&&(L=!0),p=i;break;case`defaultValue`:i!==a&&(L=!0),m=i;break;case`children`:break;case`dangerouslySetInnerHTML`:if(i!=null)throw Error(s(91));break;default:i!==a&&$(e,t,o,i,r,a)}un(e,p,m);return;case`option`:for(var h in n)if(p=n[h],n.hasOwnProperty(h)&&p!=null&&!r.hasOwnProperty(h))switch(h){case`selected`:e.selected=!1;break;default:$(e,t,h,null,r,p)}for(l in r)if(p=r[l],m=n[l],r.hasOwnProperty(l)&&p!==m&&(p!=null||m!=null))switch(l){case`selected`:p!==m&&(L=!0),e.selected=p&&typeof p!=`function`&&typeof p!=`symbol`;break;default:$(e,t,l,p,r,m)}return;case`img`:case`link`:case`area`:case`base`:case`br`:case`col`:case`embed`:case`hr`:case`keygen`:case`meta`:case`param`:case`source`:case`track`:case`wbr`:case`menuitem`:for(var g in n)p=n[g],n.hasOwnProperty(g)&&p!=null&&!r.hasOwnProperty(g)&&$(e,t,g,null,r,p);for(u in r)if(p=r[u],m=n[u],r.hasOwnProperty(u)&&p!==m&&(p!=null||m!=null))switch(u){case`children`:case`dangerouslySetInnerHTML`:if(p!=null)throw Error(s(137,t));break;default:$(e,t,u,p,r,m)}return;default:if(gn(t)){for(var _ in n)p=n[_],n.hasOwnProperty(_)&&p!==void 0&&!r.hasOwnProperty(_)&&tp(e,t,_,void 0,r,p);for(d in r)p=r[d],m=n[d],!r.hasOwnProperty(d)||p===m||p===void 0&&m===void 0||tp(e,t,d,p,r,m);return}}for(var v in n)p=n[v],n.hasOwnProperty(v)&&p!=null&&!r.hasOwnProperty(v)&&$(e,t,v,null,r,p);for(f in r)p=r[f],m=n[f],!r.hasOwnProperty(f)||p===m||p==null&&m==null||$(e,t,f,p,r,m)}function ap(e){switch(e){case`css`:case`script`:case`font`:case`img`:case`image`:case`input`:case`link`:return!0;default:return!1}}function op(){if(typeof performance.getEntriesByType==`function`){for(var e=0,t=0,n=performance.getEntriesByType(`resource`),r=0;r<n.length;r++){var i=n[r],a=i.transferSize,o=i.initiatorType,s=i.duration;if(a&&s&&ap(o)){for(o=0,s=i.responseEnd,r+=1;r<n.length;r++){var c=n[r],l=c.startTime;if(l>s)break;var u=c.transferSize,d=c.initiatorType;u&&ap(d)&&(c=c.responseEnd,o+=u*(c<s?1:(s-l)/(c-l)))}if(--r,t+=8*(a+o)/(i.duration/1e3),e++,10<e)break}}if(0<e)return t/e/1e6}return navigator.connection&&(e=navigator.connection.downlink,typeof e==`number`)?e:5}var sp=null,cp=null;function lp(e){return e.nodeType===9?e:e.ownerDocument}function up(e){switch(e){case`http://www.w3.org/2000/svg`:return 1;case`http://www.w3.org/1998/Math/MathML`:return 2;default:return 0}}function dp(e,t){if(e===0)switch(t){case`svg`:return 1;case`math`:return 2;default:return 0}return e===1&&t===`foreignObject`?0:e}function fp(e,t,n,r){return n=lp(n).createElement(e),n[wt]=r,n[Tt]=t,np(n,e,t),Rt(n),n}function pp(e,t){return e===`textarea`||e===`noscript`||typeof t.children==`string`||typeof t.children==`number`||typeof t.children==`bigint`||typeof t.dangerouslySetInnerHTML==`object`&&t.dangerouslySetInnerHTML!==null&&t.dangerouslySetInnerHTML.__html!=null}var mp=null;function hp(){var e=window.event;return e&&e.type===`popstate`?e!==mp&&(mp=e,!0):(mp=null,!1)}var gp=typeof setTimeout==`function`?setTimeout:void 0,_p=typeof clearTimeout==`function`?clearTimeout:void 0,vp=typeof Promise==`function`?Promise:void 0,yp=typeof requestAnimationFrame==`function`?requestAnimationFrame:gp,bp=typeof queueMicrotask==`function`?queueMicrotask:vp===void 0?gp:function(e){return vp.resolve(null).then(e).catch(xp)};function xp(e){setTimeout(function(){throw e})}function Sp(e){return e===`head`}function Cp(e,t){var n=t,r=0;do{var i=n.nextSibling;if(e.removeChild(n),i&&i.nodeType===8){if(n=i.data,n===`/$`||n===`/&`){if(r===0){e.removeChild(i),Hh(t);return}r--}else if(n===`$`||n===`$?`||n===`$~`||n===`$!`||n===`&`)r++;else if(n===`html`)_m(e.ownerDocument.documentElement);else if(n===`head`){n=e.ownerDocument.head,_m(n);for(var a=n.firstChild;a;){var o=a.nextSibling,s=a.nodeName;a[jt]||s===`SCRIPT`||s===`STYLE`||s===`LINK`&&a.rel.toLowerCase()===`stylesheet`||n.removeChild(a),a=o}}else n===`body`&&_m(e.ownerDocument.body)}n=i}while(n);Hh(t)}function wp(e,t){var n=e;e=0;do{var r=n.nextSibling;if(n.nodeType===1?t?(n._stashedDisplay=n.style.display,n.style.display=`none`):(n.style.display=n._stashedDisplay||``,n.getAttribute(`style`)===``&&n.removeAttribute(`style`)):n.nodeType===3&&(t?(n._stashedText=n.nodeValue,n.nodeValue=``):n.nodeValue=n._stashedText||``),r&&r.nodeType===8){if(n=r.data,n===`/$`){if(e===0)break;e--}else n!==`$`&&n!==`$?`&&n!==`$~`&&n!==`$!`||e++}n=r}while(n)}function Tp(e,t,n){if(t=CSS.escape(t)===t?t:`r-`+btoa(t).replace(/=/g,``),e.style.viewTransitionName=t,n!=null&&(e.style.viewTransitionClass=n),n=getComputedStyle(e),n.display===`inline`){if(t=e.getClientRects(),t.length===1)var r=1;else for(var i=r=0;i<t.length;i++){var a=t[i];0<a.width&&0<a.height&&r++}r===1&&(e=e.style,e.display=t.length===1?`inline-block`:`block`,e.marginTop=`-`+n.paddingTop,e.marginBottom=`-`+n.paddingBottom)}}function Ep(e,t){e=e.style,t=t.style;var n=t==null?null:t.hasOwnProperty(`viewTransitionName`)?t.viewTransitionName:t.hasOwnProperty(`view-transition-name`)?t[`view-transition-name`]:null;e.viewTransitionName=n==null||typeof n==`boolean`?``:(``+n).trim(),n=t==null?null:t.hasOwnProperty(`viewTransitionClass`)?t.viewTransitionClass:t.hasOwnProperty(`view-transition-class`)?t[`view-transition-class`]:null,e.viewTransitionClass=n==null||typeof n==`boolean`?``:(``+n).trim(),e.display===`inline-block`&&(t==null?e.display=e.margin=``:(n=t.display,e.display=n==null||typeof n==`boolean`?``:n,n=t.margin,n==null?(n=t.hasOwnProperty(`marginTop`)?t.marginTop:t[`margin-top`],e.marginTop=n==null||typeof n==`boolean`?``:n,t=t.hasOwnProperty(`marginBottom`)?t.marginBottom:t[`margin-bottom`],e.marginBottom=t==null||typeof t==`boolean`?``:t):e.margin=n))}function Dp(e,t,n){return n=n.ownerDocument.defaultView,{rect:e,abs:t.position===`absolute`||t.position===`fixed`,clip:t.clipPath!==`none`||t.overflow!==`visible`||t.filter!==`none`||t.mask!==`none`||t.mask!==`none`||t.borderRadius!==`0px`,view:0<=e.bottom&&0<=e.right&&e.top<=n.innerHeight&&e.left<=n.innerWidth}}function Op(e){return Dp(e.getBoundingClientRect(),getComputedStyle(e),e)}function kp(e){var t=e.getBoundingClientRect();t=new DOMRect(t.x+2e4,t.y+2e4,t.width,t.height);var n=getComputedStyle(e);return Dp(t,n,e)}function Ap(e){return e.documentElement.clientHeight}function jp(e){this.addEventListener(`load`,e),this.addEventListener(`error`,e)}function Mp(e,t,n,r,i,a,o,s,c){var l=t.nodeType===9?t:t.ownerDocument;try{var u=l.startViewTransition({update:function(){var t=l.defaultView,n=t.navigation&&t.navigation.transition,o=l.fonts.status;r();var s=[];if(o===`loaded`&&(Ap(l),l.fonts.status===`loading`&&s.push(l.fonts.ready)),o=s.length,e!==null)for(var c=e.suspenseyImages,u=0,d=0;d<c.length;d++){var f=c[d];if(!f.complete){var p=f.getBoundingClientRect();if(0<p.bottom&&0<p.right&&p.top<t.innerHeight&&p.left<t.innerWidth){if(u+=Xm(f),u>$m){s.length=o;break}f=new Promise(jp.bind(f)),s.push(f)}}}if(0<s.length)return t=Promise.race([Promise.all(s),new Promise(function(e){return setTimeout(e,500)})]).then(i,i),(n?Promise.allSettled([n.finished,t]):t).then(a,a);if(i(),n)return n.finished.then(a,a);a()},types:n});l.__reactViewTransition=u;var d=[];return u.ready.then(function(){for(var e=l.documentElement.getAnimations({subtree:!0}),t=0;t<e.length;t++){var n=e[t],r=n.effect,i=r.pseudoElement;if(i!=null&&i.startsWith(`::view-transition`)){d.push(n),n=r.getKeyframes();for(var a=i=void 0,s=!0,c=0;c<n.length;c++){var u=n[c],f=u.width;if(i===void 0)i=f;else if(i!==f){s=!1;break}if(f=u.height,a===void 0)a=f;else if(a!==f){s=!1;break}delete u.width,delete u.height,u.transform===`none`&&delete u.transform}s&&i!==void 0&&a!==void 0&&(r.setKeyframes(n),s=getComputedStyle(r.target,r.pseudoElement),s.width!==i||s.height!==a)&&(s=n[0],s.width=i,s.height=a,s=n[n.length-1],s.width=i,s.height=a,r.setKeyframes(n))}}o()},function(e){l.__reactViewTransition===u&&(l.__reactViewTransition=null);try{if(typeof e==`object`&&e)switch(e.name){case`InvalidStateError`:(e.message===`View transition was skipped because document visibility state is hidden.`||e.message===`Skipping view transition because document visibility state has become hidden.`||e.message===`Skipping view transition because viewport size changed.`||e.message===`Transition was aborted because of invalid state`)&&(e=null)}e!==null&&c(e)}finally{r(),i(),o()}}),u.finished.finally(function(){for(var e=0;e<d.length;e++)d[e].cancel();l.__reactViewTransition===u&&(l.__reactViewTransition=null),s()}),u}catch{return r(),i(),o(),null}}function Np(e,t){this._scope=document.documentElement,this._selector=`::view-transition-`+e+`(`+t+`)`}Np.prototype.animate=function(e,t){return t=typeof t==`number`?{duration:t}:D({},t),t.pseudoElement=this._selector,this._scope.animate(e,t)},Np.prototype.getAnimations=function(){for(var e=this._scope,t=this._selector,n=e.getAnimations({subtree:!0}),r=[],i=0;i<n.length;i++){var a=n[i].effect;a!==null&&a.target===e&&a.pseudoElement===t&&r.push(n[i])}return r},Np.prototype.getComputedStyle=function(){return getComputedStyle(this._scope,this._selector)};function Pp(e){return{name:e,group:new Np(`group`,e),imagePair:new Np(`image-pair`,e),old:new Np(`old`,e),new:new Np(`new`,e)}}function Fp(e){this._fragmentFiber=e,this._observers=this._eventListeners=null}Fp.prototype.addEventListener=function(e,t,n){var r=null,i=null;if(!(n!=null&&typeof n!=`boolean`&&(r=n.signal||null,r!==null&&r.aborted))){this._eventListeners===null&&(this._eventListeners=[]);var a=this._eventListeners;if(Bp(a,e,t,n)===-1){var o=this,s=t;n!=null&&typeof n!=`boolean`&&!0===n.once&&(s=function(r){o.removeEventListener(e,t,n),typeof t==`function`?t.call(this,r):t.handleEvent(r)}),r!==null&&(i=o.removeEventListener.bind(o,e,t,n),r.addEventListener(`abort`,i,{once:!0}),i=r.removeEventListener.bind(r,`abort`,i)),r=Rp(n),a.push({type:e,listener:t,optionsOrUseCapture:n,attachedListener:s,cleanup:i}),h(this._fragmentFiber.child,!1,Ip,e,s,r)}this._eventListeners=a}};function Ip(e,t,n,r){return b(e).addEventListener(t,n,r),!1}Fp.prototype.removeEventListener=function(e,t,n){var r=this._eventListeners;if(r!==null&&(t=Bp(r,e,t,n),t!==-1)){var i=r[t];n=i.attachedListener;var a=i.cleanup;i=Rp(i.optionsOrUseCapture),h(this._fragmentFiber.child,!1,Lp,e,n,i),r.splice(t,1),a!==null&&a()}};function Lp(e,t,n,r){return b(e).removeEventListener(t,n,r),!1}function Rp(e){return e!=null&&typeof e!=`boolean`&&(!0===e.once||e.signal instanceof AbortSignal)?{capture:e.capture,passive:e.passive}:e}function zp(e){return e==null?`c=0`:typeof e==`boolean`?`c=`+(e?`1`:`0`):`c=`+(e.capture?`1`:`0`)}function Bp(e,t,n,r){if(e.length===0)return-1;r=zp(r);for(var i=0;i<e.length;i++){var a=e[i];if(a.type===t&&a.listener===n&&zp(a.optionsOrUseCapture)===r)return i}return-1}Fp.prototype.dispatchEvent=function(e){var t=g(this._fragmentFiber);if(t===null)return!0;t=b(t);var n=this._eventListeners;if(n!==null&&0<n.length||!e.bubbles){var r=t.nodeType===9?t.createComment(``):document.createTextNode(``);if(n)for(var i=0;i<n.length;i++){var a=n[i];r.addEventListener(a.type,a.attachedListener,Rp(a.optionsOrUseCapture))}if(t.appendChild(r),e=r.dispatchEvent(e),n)for(i=0;i<n.length;i++)a=n[i],r.removeEventListener(a.type,a.attachedListener,Rp(a.optionsOrUseCapture));return t.removeChild(r),e}return t.dispatchEvent(e)},Fp.prototype.focus=function(e){h(this._fragmentFiber.child,!0,Vp,e,void 0,void 0)};function Vp(e,t){return e.tag!==6&&(e=b(e),pm(e,t))}Fp.prototype.focusLast=function(e){var t=[];h(this._fragmentFiber.child,!0,Hp,t,void 0,void 0);for(var n=t.length-1;0<=n&&!Vp(t[n],e);n--);};function Hp(e,t){return t.push(e),!1}Fp.prototype.blur=function(){var e=g(this._fragmentFiber);e!==null&&(e=b(e),e=lp(e).activeElement,e!==null&&h(this._fragmentFiber.child,!1,Up,e,void 0,void 0))};function Up(e,t){return e.tag!==6&&(e=b(e),e===t||e.contains(t)?(t.blur(),!0):!1)}Fp.prototype.observeUsing=function(e){this._observers===null&&(this._observers=/* @__PURE__ */ new Set),this._observers.add(e),h(this._fragmentFiber.child,!1,Wp,e,void 0,void 0)};function Wp(e,t){return e.tag===6||(e=b(e),t.observe(e)),!1}Fp.prototype.unobserveUsing=function(e){var t=this._observers;if(t!==null&&t.has(e)){t.delete(e),h(this._fragmentFiber.child,!1,Gp,e,void 0,void 0);for(var n=t=0;n<Kp.length;n++){var r=Kp[n];r.fragmentInstance===this&&r.observer===e?e.unobserve(r.instance):Kp[t++]=r}Kp.length=t}};function Gp(e,t){return e.tag===6||(e=b(e),t.unobserve(e)),!1}var Kp=[],qp=!1;function Jp(e,t,n){Kp.push({fragmentInstance:e,observer:t,instance:n}),qp||(qp=!0,mm(function(){qp=!1;var e=Kp;Kp=[];for(var t=0;t<e.length;t++){var n=e[t];n.observer.unobserve(n.instance)}}))}Fp.prototype.getClientRects=function(){var e=[];return h(this._fragmentFiber.child,!1,Yp,e,void 0,void 0),e};function Yp(e,t){if(e.tag===6){e=e.stateNode;var n=e.ownerDocument.createRange();n.selectNodeContents(e),t.push.apply(t,n.getClientRects())}else e=b(e),t.push.apply(t,e.getClientRects());return!1}Fp.prototype.getRootNode=function(e){var t=g(this._fragmentFiber);return t===null?this:b(t).getRootNode(e)},Fp.prototype.compareDocumentPosition=function(e){var t=g(this._fragmentFiber);if(t===null)return Node.DOCUMENT_POSITION_DISCONNECTED;var n=[];h(this._fragmentFiber.child,!1,Hp,n,void 0,void 0);var r=b(t);if(n.length===0){if(n=r,_(this._fragmentFiber)){a:{for(t=this._fragmentFiber.return;t!==null;){if(t.tag===4){t=t.stateNode.containerInfo;break a}if(t.tag===3||t.tag===5||t.tag===27)break;t=t.return}t=null}t!=null&&(n=t)}t=this._fragmentFiber;var i=r=n.compareDocumentPosition(e);return n===e?i=Node.DOCUMENT_POSITION_CONTAINS:r&Node.DOCUMENT_POSITION_CONTAINED_BY&&(n=v(t)[1],n===null?i=Node.DOCUMENT_POSITION_PRECEDING:(e=b(n).compareDocumentPosition(e),i=e===0||e&Node.DOCUMENT_POSITION_FOLLOWING?Node.DOCUMENT_POSITION_FOLLOWING:Node.DOCUMENT_POSITION_PRECEDING)),i|=Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC}t=b(n[0]),i=b(n[n.length-1]);var a=_(this._fragmentFiber)?t.parentElement:r;if(a==null)return Node.DOCUMENT_POSITION_DISCONNECTED;r=a.compareDocumentPosition(t)&Node.DOCUMENT_POSITION_CONTAINED_BY,a=a.compareDocumentPosition(i)&Node.DOCUMENT_POSITION_CONTAINED_BY;var o=t.compareDocumentPosition(e),s=i.compareDocumentPosition(e),c=o&Node.DOCUMENT_POSITION_CONTAINED_BY||s&Node.DOCUMENT_POSITION_CONTAINED_BY;return s=r&&a&&o&Node.DOCUMENT_POSITION_FOLLOWING&&s&Node.DOCUMENT_POSITION_PRECEDING,t=r&&t===e||a&&i===e||c||s?Node.DOCUMENT_POSITION_CONTAINED_BY:!r&&t===e||!a&&i===e?Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC:o,t&Node.DOCUMENT_POSITION_DISCONNECTED||t&Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC||Xp(t,this._fragmentFiber,n[0],n[n.length-1],e)?t:Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC};function Xp(e,t,n,r,i){var a=Pt(i);if(e&Node.DOCUMENT_POSITION_CONTAINED_BY){if(n=!!a)a:{for(;a!==null;){if(a.tag===7&&(a===t||a.alternate===t)){n=!0;break a}a=a.return}n=!1}return n}if(e&Node.DOCUMENT_POSITION_CONTAINS){if(a===null)return a=i.ownerDocument,i===a||i===a.documentElement||i===a.body;a:{for(a=t,t=g(t);a!==null;){if(!(a.tag!==5&&a.tag!==3&&a.tag!==27||a!==t&&a.alternate!==t)){a=!0;break a}a=a.return}a=!1}return a}return e&Node.DOCUMENT_POSITION_PRECEDING?((t=!!a)&&!(t=a===n)&&(t=E(n,a,T),t===null?t=!1:(h(t,!0,C,a,n),a=x,x=null,t=a!==null)),t):e&Node.DOCUMENT_POSITION_FOLLOWING?((t=!!a)&&!(t=a===r)&&(t=E(r,a,T),t===null?t=!1:(h(t,!0,w,a,r),a=x,S=x=null,t=a!==null)),t):!1}function Zp(e,t){var n=e.ownerDocument.createRange();n.selectNodeContents(e),e=n.getBoundingClientRect(),window.scrollTo(window.scrollX+e.left,t?window.scrollY+e.top:window.scrollY+e.bottom-window.innerHeight)}Fp.prototype.scrollIntoView=function(e){if(typeof e==`object`)throw Error(s(566));var t=[];h(this._fragmentFiber.child,!1,Hp,t,void 0,void 0);var n=!1!==e;if(t.length===0){var r=v(this._fragmentFiber);if(r=n?r[1]||r[0]||g(this._fragmentFiber):r[0]||r[1],r===null)return;if(r.tag===6){e=b(r),Zp(e,n);return}if(r=b(r),r.nodeType!==9){if(r.nodeType===11){n=`host`in r?r.host:null,n!==null&&n.scrollIntoView(e);return}r.scrollIntoView(e)}}for(r=n?t.length-1:0;r!==(n?-1:t.length);){var i=t[r];i.tag===6?(i=b(i),Zp(i,n)):b(i).scrollIntoView(e),r+=n?-1:1}};function Qp(e,t){return e=b(e),$p(e,t),!1}function $p(e,t){e.reactFragments??=/* @__PURE__ */ new Set,e.reactFragments.add(t)}function em(e,t){var n=t._eventListeners;if(n!==null)for(var r=0;r<n.length;r++){var i=n[r];e.addEventListener(i.type,i.attachedListener,Rp(i.optionsOrUseCapture))}e.nodeType!==3&&(n=t._observers,n!==null&&n.forEach(function(n){for(var r=0,i=0;i<Kp.length;i++){var a=Kp[i];(a.fragmentInstance!==t||a.observer!==n||a.instance!==e)&&(Kp[r++]=a)}Kp.length=r,n.observe(e)}),$p(e,t))}function tm(e,t){var n=t._eventListeners;if(n!==null)for(var r=0;r<n.length;r++){var i=n[r];e.removeEventListener(i.type,i.attachedListener,Rp(i.optionsOrUseCapture))}e.nodeType!==3&&(n=t._observers,n!==null&&n.forEach(function(n){typeof n.rootMargin==`string`?Jp(t,n,e):n.unobserve(e)}),e.reactFragments!=null&&e.reactFragments.delete(t))}function nm(e){var t=e.firstChild;for(t&&t.nodeType===10&&(t=t.nextSibling);t;){var n=t;switch(t=t.nextSibling,n.nodeName){case`HTML`:case`HEAD`:case`BODY`:nm(n),Nt(n);continue;case`SCRIPT`:case`STYLE`:continue;case`LINK`:if(n.rel.toLowerCase()===`stylesheet`)continue}e.removeChild(n)}}function rm(e,t,n,r){for(;e.nodeType===1;){var i=n;if(e.nodeName.toLowerCase()!==t.toLowerCase()){if(!r&&(e.nodeName!==`INPUT`||e.type!==`hidden`))break}else if(!r){if(t===`input`&&e.type===`hidden`){var a=i.name==null?null:``+i.name;if(i.type===`hidden`&&e.getAttribute(`name`)===a)return e}else return e}else if(!e[jt])switch(t){case`meta`:if(!e.hasAttribute(`itemprop`))break;return e;case`link`:if(a=e.getAttribute(`rel`),a===`stylesheet`&&e.hasAttribute(`data-precedence`)||a!==i.rel||e.getAttribute(`href`)!==(i.href==null||i.href===``?null:i.href)||e.getAttribute(`crossorigin`)!==(i.crossOrigin==null?null:i.crossOrigin)||e.getAttribute(`title`)!==(i.title==null?null:i.title))break;return e;case`style`:if(e.hasAttribute(`data-precedence`))break;return e;case`script`:if(a=e.getAttribute(`src`),(a!==(i.src==null?null:i.src)||e.getAttribute(`type`)!==(i.type==null?null:i.type)||e.getAttribute(`crossorigin`)!==(i.crossOrigin==null?null:i.crossOrigin))&&a&&e.hasAttribute(`async`)&&!e.hasAttribute(`itemprop`))break;return e;default:return e}if(e=lm(e.nextSibling),e===null)break}return null}function im(e,t,n){if(t===``)return null;for(;e.nodeType!==3;)if((e.nodeType!==1||e.nodeName!==`INPUT`||e.type!==`hidden`)&&!n||(e=lm(e.nextSibling),e===null))return null;return e}function am(e,t){for(;e.nodeType!==8;)if((e.nodeType!==1||e.nodeName!==`INPUT`||e.type!==`hidden`)&&!t||(e=lm(e.nextSibling),e===null))return null;return e}function om(e){return e.data===`$?`||e.data===`$~`}function sm(e){return e.data===`$!`||e.data===`$?`&&e.ownerDocument.readyState!==`loading`}function cm(e,t){var n=e.ownerDocument;if(e.data===`$~`)e._reactRetry=t;else if(e.data!==`$?`||n.readyState!==`loading`)t();else{var r=function(){t(),n.removeEventListener(`DOMContentLoaded`,r)};n.addEventListener(`DOMContentLoaded`,r),e._reactRetry=r}}function lm(e){for(;e!=null;e=e.nextSibling){var t=e.nodeType;if(t===1||t===3)break;if(t===8){if(t=e.data,t===`$`||t===`$!`||t===`$?`||t===`$~`||t===`&`||t===`F!`||t===`F`)break;if(t===`/$`||t===`/&`)return null}}return e}var um=null;function dm(e){e=e.nextSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n===`/$`||n===`/&`){if(t===0)return lm(e.nextSibling);t--}else n!==`$`&&n!==`$!`&&n!==`$?`&&n!==`$~`&&n!==`&`||t++}e=e.nextSibling}return null}function fm(e){e=e.previousSibling;for(var t=0;e;){if(e.nodeType===8){var n=e.data;if(n===`$`||n===`$!`||n===`$?`||n===`$~`||n===`&`){if(t===0)return e;t--}else n!==`/$`&&n!==`/&`||t++}e=e.previousSibling}return null}function pm(e,t){function n(){r=!0}if(e.ownerDocument.activeElement===e)return!0;var r=!1;try{e.ownerDocument.addEventListener(`focus`,n,!0),(e.focus||HTMLElement.prototype.focus).call(e,t)}finally{e.ownerDocument.removeEventListener(`focus`,n,!0)}return r}function mm(e){yp(function(){yp(function(t){return e(t)})})}function hm(e,t,n){switch(t=lp(n),e){case`html`:if(e=t.documentElement,!e)throw Error(s(452));return e;case`head`:if(e=t.head,!e)throw Error(s(453));return e;case`body`:if(e=t.body,!e)throw Error(s(454));return e;default:throw Error(s(451))}}function gm(e,t,n){for(var r in n){var i=n[r];n.hasOwnProperty(r)&&i!=null&&$(e,t,r,null,rp,i)}n.dangerouslySetInnerHTML!=null&&(e.textContent=``),e.onclick===bn&&(e.onclick=null),Nt(e)}function _m(e){for(var t=e.attributes;t.length;)e.removeAttributeNode(t[0]);Nt(e)}var vm=/* @__PURE__ */ new Map,ym=/* @__PURE__ */ new Set;function bm(e){if(typeof e.getRootNode==`function`){var t=e.getRootNode();if(t.nodeType===9||t.nodeType===11)return t}return e.nodeType===9?e:e.ownerDocument}var xm=P.d;P.d={f:Sm,r:Cm,D:Em,C:Dm,L:Om,m:km,X:jm,S:Am,M:Mm};function Sm(){var e=xm.f(),t=zd();return e||t}function Cm(e){var t=Ft(e);t!==null&&t.tag===5&&t.type===`form`?ic(t):xm.r(e)}var wm=typeof document>`u`?null:document;function Tm(e,t,n){var r=wm;if(r&&typeof t==`string`&&t){var i=an(t);i=`link[rel="`+e+`"][href="`+i+`"]`,typeof n==`string`&&(i+=`[crossorigin="`+n+`"]`),ym.has(i)||(ym.add(i),e={rel:e,crossOrigin:n,href:t},r.querySelector(i)===null&&(t=r.createElement(`link`),np(t,`link`,e),Rt(t),r.head.appendChild(t)))}}function Em(e){xm.D(e),Tm(`dns-prefetch`,e,null)}function Dm(e,t){xm.C(e,t),Tm(`preconnect`,e,t)}function Om(e,t,n){xm.L(e,t,n);var r=wm;if(r&&e&&t){var i=`link[rel="preload"][as="`+an(t)+`"]`;t===`image`&&n&&n.imageSrcSet?(i+=`[imagesrcset="`+an(n.imageSrcSet)+`"]`,typeof n.imageSizes==`string`&&(i+=`[imagesizes="`+an(n.imageSizes)+`"]`)):i+=`[href="`+an(e)+`"]`;var a=i;switch(t){case`style`:a=Pm(e);break;case`script`:a=Rm(e)}if(!(vm.has(a)||(e=D({rel:`preload`,href:t===`image`&&n&&n.imageSrcSet?void 0:e,as:t},n),vm.set(a,e),r.querySelector(i)!==null||t===`style`&&r.querySelector(Fm(a))||t===`script`&&r.querySelector(zm(a))))){var o=r.createElement(`link`);np(o,`link`,e),t===`style`&&(o[Mt]=!0,o.onload=o.onerror=function(){zt(o)}),Rt(o),r.head.appendChild(o)}}}function km(e,t){xm.m(e,t);var n=wm;if(n&&e){var r=t&&typeof t.as==`string`?t.as:`script`,i=`link[rel="modulepreload"][as="`+an(r)+`"][href="`+an(e)+`"]`,a=i;switch(r){case`audioworklet`:case`paintworklet`:case`serviceworker`:case`sharedworker`:case`worker`:case`script`:a=Rm(e)}if(!vm.has(a)&&(e=D({rel:`modulepreload`,href:e},t),vm.set(a,e),n.querySelector(i)===null)){switch(r){case`audioworklet`:case`paintworklet`:case`serviceworker`:case`sharedworker`:case`worker`:case`script`:if(n.querySelector(zm(a)))return}r=n.createElement(`link`),np(r,`link`,e),Rt(r),n.head.appendChild(r)}}}function Am(e,t,n){xm.S(e,t,n);var r=wm;if(r&&e){var i=Lt(r).hoistableStyles,a=Pm(e);t||=`default`;var o=i.get(a);if(!o){var s={loading:0,preload:null};if(o=r.querySelector(Fm(a)))s.loading=5;else{e=D({rel:`stylesheet`,href:e,"data-precedence":t},n),(n=vm.get(a))&&Hm(e,n);var c=o=r.createElement(`link`);Rt(c),np(c,`link`,e),c._p=new Promise(function(e,t){c.onload=e,c.onerror=t}),c.addEventListener(`load`,function(){s.loading|=1}),c.addEventListener(`error`,function(){s.loading|=2}),s.loading|=4,Vm(o,t,r)}o={type:`stylesheet`,instance:o,count:1,state:s},i.set(a,o)}}}function jm(e,t){xm.X(e,t);var n=wm;if(n&&e){var r=Lt(n).hoistableScripts,i=Rm(e),a=r.get(i);a||(a=n.querySelector(zm(i)),a||(e=D({src:e,async:!0},t),(t=vm.get(i))&&Um(e,t),a=n.createElement(`script`),Rt(a),np(a,`link`,e),n.head.appendChild(a)),a={type:`script`,instance:a,count:1,state:null},r.set(i,a))}}function Mm(e,t){xm.M(e,t);var n=wm;if(n&&e){var r=Lt(n).hoistableScripts,i=Rm(e),a=r.get(i);a||(a=n.querySelector(zm(i)),a||(e=D({src:e,async:!0,type:`module`},t),(t=vm.get(i))&&Um(e,t),a=n.createElement(`script`),Rt(a),np(a,`link`,e),n.head.appendChild(a)),a={type:`script`,instance:a,count:1,state:null},r.set(i,a))}}function Nm(e,t,n,r){var i=(i=we.current)?bm(i):null;if(!i)throw Error(s(446));switch(e){case`meta`:case`title`:return null;case`style`:return typeof n.precedence==`string`&&typeof n.href==`string`?(n=Pm(n.href),t=Lt(i).hoistableStyles,r=t.get(n),r||(r={type:`style`,instance:null,count:0,state:null},t.set(n,r)),r):{type:`void`,instance:null,count:0,state:null};case`link`:if(n.rel===`stylesheet`&&typeof n.href==`string`&&typeof n.precedence==`string`){e=Pm(n.href);var a=Lt(i).hoistableStyles,o=a.get(e);if(o||(i=i.ownerDocument||i,o={type:`stylesheet`,instance:null,count:0,state:{loading:0,preload:null}},a.set(e,o),(a=i.querySelector(Fm(e)))?a._p||(o.instance=a,o.state.loading=5):(a=vm.get(e),a||(a={rel:`preload`,as:`style`,href:n.href,crossOrigin:n.crossOrigin,integrity:n.integrity,media:n.media,hrefLang:n.hrefLang,referrerPolicy:n.referrerPolicy},vm.set(e,a)),Lm(i,e,a,o.state))),t&&r===null)throw Error(s(528,``));return o}if(t&&r!==null)throw Error(s(529,``));return null;case`script`:return t=n.async,n=n.src,typeof n==`string`&&t&&typeof t!=`function`&&typeof t!=`symbol`?(n=Rm(n),t=Lt(i).hoistableScripts,r=t.get(n),r||(r={type:`script`,instance:null,count:0,state:null},t.set(n,r)),r):{type:`void`,instance:null,count:0,state:null};default:throw Error(s(444,e))}}function Pm(e){return`href="`+an(e)+`"`}function Fm(e){return`link[rel="stylesheet"][`+e+`]`}function Im(e){return D({},e,{"data-precedence":e.precedence,precedence:null})}function Lm(e,t,n,r){if(t=e.querySelector(`link[rel="preload"][as="style"][`+t+`]`)){if(!0!==t[Mt]){r.loading=1;return}}else t=e.createElement(`link`),t[Mt]=!0,t.onload=t.onerror=zt.bind(null,t),np(t,`link`,n),Rt(t),e.head.appendChild(t);r.preload=t,t.addEventListener(`load`,function(){return r.loading|=1}),t.addEventListener(`error`,function(){return r.loading|=2})}function Rm(e){return`[src="`+an(e)+`"]`}function zm(e){return`script[async]`+e}function Bm(e,t,n){if(t.count++,t.instance===null)switch(t.type){case`style`:var r=e.querySelector(`style[data-href~="`+an(n.href)+`"]`);if(r)return t.instance=r,Rt(r),r;var i=D({},n,{"data-href":n.href,"data-precedence":n.precedence,href:null,precedence:null});return r=(e.ownerDocument||e).createElement(`style`),Rt(r),np(r,`style`,i),Vm(r,n.precedence,e),t.instance=r;case`stylesheet`:i=Pm(n.href);var a=e.querySelector(Fm(i));if(a)return t.state.loading|=4,t.instance=a,Rt(a),a;r=Im(n),(i=vm.get(i))&&Hm(r,i),a=(e.ownerDocument||e).createElement(`link`),Rt(a);var o=a;return o._p=new Promise(function(e,t){o.onload=e,o.onerror=t}),np(a,`link`,r),t.state.loading|=4,Vm(a,n.precedence,e),t.instance=a;case`script`:return a=Rm(n.src),(i=e.querySelector(zm(a)))?(t.instance=i,Rt(i),i):(r=n,(i=vm.get(a))&&(r=D({},n),Um(r,i)),e=e.ownerDocument||e,i=e.createElement(`script`),Rt(i),np(i,`link`,r),e.head.appendChild(i),t.instance=i);case`void`:return null;default:throw Error(s(443,t.type))}else t.type===`stylesheet`&&!(t.state.loading&4)&&(r=t.instance,t.state.loading|=4,Vm(r,n.precedence,e));return t.instance}function Vm(e,t,n){for(var r=n.querySelectorAll(`link[rel="stylesheet"][data-precedence],style[data-precedence]`),i=r.length?r[r.length-1]:null,a=i,o=0;o<r.length;o++){var s=r[o];if(s.dataset.precedence===t)a=s;else if(a!==i)break}a?a.parentNode.insertBefore(e,a.nextSibling):(t=n.nodeType===9?n.head:n,t.insertBefore(e,t.firstChild))}function Hm(e,t){e.crossOrigin??=t.crossOrigin,e.referrerPolicy??=t.referrerPolicy,e.title??=t.title}function Um(e,t){e.crossOrigin??=t.crossOrigin,e.referrerPolicy??=t.referrerPolicy,e.integrity??=t.integrity}var Wm=null;function Gm(e,t,n){if(Wm===null){var r=/* @__PURE__ */ new Map,i=Wm=/* @__PURE__ */ new Map;i.set(n,r)}else i=Wm,r=i.get(n),r||(r=/* @__PURE__ */ new Map,i.set(n,r));if(r.has(e))return r;for(r.set(e,null),n=n.getElementsByTagName(e),i=0;i<n.length;i++){var a=n[i];if(!(a[jt]||a[wt]||e===`link`&&a.getAttribute(`rel`)===`stylesheet`)&&a.namespaceURI!==`http://www.w3.org/2000/svg`){var o=a.getAttribute(t)||``;o=e+o;var s=r.get(o);s?s.push(a):r.set(o,[a])}}return r}function Km(e,t,n){e=e.ownerDocument||e,e.head.insertBefore(n,t===`title`?e.querySelector(`head > title`):null)}function qm(e,t,n){if(n===1||t.itemProp!=null)return!1;switch(e){case`meta`:case`title`:return!0;case`style`:if(typeof t.precedence!=`string`||typeof t.href!=`string`||t.href===``)break;return!0;case`link`:if(typeof t.rel!=`string`||typeof t.href!=`string`||t.href===``||t.onLoad||t.onError)break;switch(t.rel){case`stylesheet`:return e=t.disabled,typeof t.precedence==`string`&&e==null;default:return!0}case`script`:if(t.async&&typeof t.async!=`function`&&typeof t.async!=`symbol`&&!t.onLoad&&!t.onError&&t.src&&typeof t.src==`string`)return!0}return!1}function Jm(e,t){return e===`img`&&t.src!=null&&t.src!==``&&t.onLoad==null&&t.loading!==`lazy`}function Ym(e){return!(e.type===`stylesheet`&&!(e.state.loading&3))}function Xm(e){return(e.width||100)*(e.height||100)*(typeof devicePixelRatio==`number`?devicePixelRatio:1)*.25}function Zm(e,t){typeof t.decode==`function`&&(e.imgCount++,t.complete||(e.imgBytes+=Xm(t),e.suspenseyImages.push(t)),e=rh.bind(e),t.decode().then(e,e))}function Qm(e,t,n,r){if(n.type===`stylesheet`&&(typeof r.media!=`string`||!1!==matchMedia(r.media).matches)&&!(n.state.loading&4)){if(n.instance===null){var i=Pm(r.href),a=t.querySelector(Fm(i));if(a){t=a._p,typeof t==`object`&&t&&typeof t.then==`function`&&(e.count++,e=nh.bind(e),t.then(e,e)),n.state.loading|=4,n.instance=a,Rt(a);return}a=t.ownerDocument||t,r=Im(r),(i=vm.get(i))&&Hm(r,i),a=a.createElement(`link`),Rt(a);var o=a;o._p=new Promise(function(e,t){o.onload=e,o.onerror=t}),np(a,`link`,r),n.instance=a}e.stylesheets===null&&(e.stylesheets=/* @__PURE__ */ new Map),e.stylesheets.set(n,t),(t=n.state.preload)&&!(n.state.loading&3)&&(e.count++,n=nh.bind(e),t.addEventListener(`load`,n),t.addEventListener(`error`,n))}}var $m=0;function eh(e,t){return e.stylesheets&&e.count===0&&ah(e,e.stylesheets),0<e.count||0<e.imgCount?function(n){var r=setTimeout(function(){if(e.stylesheets&&ah(e,e.stylesheets),e.unsuspend){var t=e.unsuspend;e.unsuspend=null,t()}},6e4+t);0<e.imgBytes&&$m===0&&($m=62500*op());var i=setTimeout(function(){if(e.waitingForImages=!1,e.count===0&&(e.stylesheets&&ah(e,e.stylesheets),e.unsuspend)){var t=e.unsuspend;e.unsuspend=null,t()}},(e.imgBytes>$m?50:800)+t);return e.unsuspend=n,function(){e.unsuspend=null,clearTimeout(r),clearTimeout(i)}}:null}function th(e){if(e.count===0&&(e.imgCount===0||!e.waitingForImages)){if(e.stylesheets)ah(e,e.stylesheets);else if(e.unsuspend){var t=e.unsuspend;e.unsuspend=null,t()}}}function nh(){this.count--,th(this)}function rh(){this.imgCount--,th(this)}var ih=null;function ah(e,t){e.stylesheets=null,e.unsuspend!==null&&(e.count++,ih=/* @__PURE__ */ new Map,t.forEach(oh,e),ih=null,nh.call(e))}function oh(e,t){if(!(t.state.loading&4)){var n=ih.get(e);if(n)var r=n.get(null);else{n=/* @__PURE__ */ new Map,ih.set(e,n);for(var i=e.querySelectorAll(`link[data-precedence],style[data-precedence]`),a=0;a<i.length;a++){var o=i[a];(o.nodeName===`LINK`||o.getAttribute(`media`)!==`not all`)&&(n.set(o.dataset.precedence,o),r=o)}r&&n.set(null,r)}i=t.instance,o=i.getAttribute(`data-precedence`),a=n.get(o)||r,a===r&&n.set(null,i),n.set(o,i),this.count++,r=nh.bind(this),i.addEventListener(`load`,r),i.addEventListener(`error`,r),a?a.parentNode.insertBefore(i,a.nextSibling):(e=e.nodeType===9?e.head:e,e.insertBefore(i,e.firstChild)),t.state.loading|=4}}var sh={$$typeof:re,Provider:null,Consumer:null,_currentValue:ve,_currentValue2:ve,_threadCount:0};function ch(e,t,n,r,i,a,o,s,c){this.tag=1,this.containerInfo=e,this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.next=this.pendingContext=this.context=this.cancelPendingCommit=null,this.callbackPriority=0,this.expirationTimes=pt(-1),this.entangledLanes=this.shellSuspendCounter=this.errorRecoveryDisabledLanes=this.expiredLanes=this.warmLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=pt(0),this.hiddenUpdates=pt(null),this.identifierPrefix=r,this.onUncaughtError=i,this.onCaughtError=a,this.onRecoverableError=o,this.pooledCache=null,this.pooledCacheLanes=0,this.formState=c,this.transitionTypes=null,this.incompleteTransitions=/* @__PURE__ */ new Map}function lh(e,t,n,r,i,a,o,s,c,l,u,d){return e=new ch(e,t,n,o,c,l,u,d,s),t=1,!0===a&&(t|=24),a=Pi(3,null,null,t),e.current=a,a.stateNode=e,t=Na(),t.refCount++,e.pooledCache=t,t.refCount++,a.memoizedState={element:r,isDehydrated:n,cache:t},go(a),e}function uh(e){return e?(e=Mi,e):Mi}function dh(e,t,n,r,i,a){i=uh(i),r.context===null?r.context=i:r.pendingContext=i,r=vo(t),r.payload={element:n},a=a===void 0?null:a,a!==null&&(r.callback=a),n=yo(e,r,t),n!==null&&(Pd(n,e,t),bo(n,e,t))}function fh(e,t){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var n=e.retryLane;e.retryLane=n!==0&&n<t?n:t}}function ph(e,t){fh(e,t),(e=e.alternate)&&fh(e,t)}function mh(e){if(e.tag===13||e.tag===31){var t=ki(e,67108864);t!==null&&Pd(t,e,67108864),ph(e,67108864)}}function hh(e){if(e.tag===13||e.tag===31){var t=jd();t=yt(t);var n=ki(e,t);n!==null&&Pd(n,e,t),ph(e,t)}}var gh=!0;function _h(e,t,n,r){var i=N.T;N.T=null;var a=P.p;try{P.p=2,yh(e,t,n,r)}finally{P.p=a,N.T=i}}function vh(e,t,n,r){var i=N.T;N.T=null;var a=P.p;try{P.p=8,yh(e,t,n,r)}finally{P.p=a,N.T=i}}function yh(e,t,n,r){if(gh){var i=bh(r);if(i===null)Kf(e,t,r,xh,n),Mh(e,r);else if(Ph(i,e,t,n,r))r.stopPropagation();else if(Mh(e,r),t&4&&-1<jh.indexOf(e)){for(;i!==null;){var a=Ft(i);if(a!==null)switch(a.tag){case 3:if(a=a.stateNode,a.current.memoizedState.isDehydrated){var o=st(a.pendingLanes);if(o!==0){var s=a;for(s.pendingLanes|=2,s.entangledLanes|=2;o;){var c=1<<31-et(o);s.entanglements[1]|=c,o&=~c}Ef(a),!(G&6)&&(_d=He()+500,Df(0,!1))}}break;case 31:case 13:s=ki(a,2),s!==null&&Pd(s,a,2),zd(),ph(a,2)}if(a=bh(r),a===null&&Kf(e,t,r,xh,n),a===i)break;i=a}i!==null&&r.stopPropagation()}else Kf(e,t,r,null,n)}}function bh(e){return e=Sn(e),Sh(e)}var xh=null;function Sh(e){if(xh=null,e=Pt(e),e!==null){var t=l(e);if(t===null)e=null;else{var n=t.tag;if(n===13){if(e=u(t),e!==null)return e;e=null}else if(n===31){if(e=d(t),e!==null)return e;e=null}else if(n===3){if(t.stateNode.current.memoizedState.isDehydrated)return t.tag===3?t.stateNode.containerInfo:null;e=null}else t!==e&&(e=null)}}return xh=e,null}function Ch(e){switch(e){case`beforetoggle`:case`cancel`:case`click`:case`close`:case`contextmenu`:case`copy`:case`cut`:case`auxclick`:case`dblclick`:case`dragend`:case`dragstart`:case`drop`:case`focusin`:case`focusout`:case`input`:case`invalid`:case`keydown`:case`keypress`:case`keyup`:case`mousedown`:case`mouseup`:case`paste`:case`pause`:case`play`:case`pointercancel`:case`pointerdown`:case`pointerup`:case`ratechange`:case`reset`:case`seeked`:case`submit`:case`toggle`:case`touchcancel`:case`touchend`:case`touchstart`:case`volumechange`:case`change`:case`selectionchange`:case`textInput`:case`compositionstart`:case`compositionend`:case`compositionupdate`:case`beforeblur`:case`afterblur`:case`beforeinput`:case`blur`:case`fullscreenchange`:case`fullscreenerror`:case`focus`:case`hashchange`:case`popstate`:case`select`:case`selectstart`:return 2;case`drag`:case`dragenter`:case`dragexit`:case`dragleave`:case`dragover`:case`mousemove`:case`mouseout`:case`mouseover`:case`pointermove`:case`pointerout`:case`pointerover`:case`resize`:case`scroll`:case`touchmove`:case`wheel`:case`mouseenter`:case`mouseleave`:case`pointerenter`:case`pointerleave`:return 8;case`message`:switch(Ue()){case We:return 2;case Ge:return 8;case Ke:case qe:return 32;case Je:return 268435456;default:return 32}default:return 32}}var wh=!1,Th=null,Eh=null,Dh=null,Oh=/* @__PURE__ */ new Map,kh=/* @__PURE__ */ new Map,Ah=[],jh=`mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset`.split(` `);function Mh(e,t){switch(e){case`focusin`:case`focusout`:Th=null;break;case`dragenter`:case`dragleave`:Eh=null;break;case`mouseover`:case`mouseout`:Dh=null;break;case`pointerover`:case`pointerout`:Oh.delete(t.pointerId);break;case`gotpointercapture`:case`lostpointercapture`:kh.delete(t.pointerId)}}function Nh(e,t,n,r,i,a){return e===null||e.nativeEvent!==a?(e={blockedOn:t,domEventName:n,eventSystemFlags:r,nativeEvent:a,targetContainers:[i]},t!==null&&(t=Ft(t),t!==null&&mh(t)),e):(e.eventSystemFlags|=r,t=e.targetContainers,i!==null&&t.indexOf(i)===-1&&t.push(i),e)}function Ph(e,t,n,r,i){switch(t){case`focusin`:return Th=Nh(Th,e,t,n,r,i),!0;case`dragenter`:return Eh=Nh(Eh,e,t,n,r,i),!0;case`mouseover`:return Dh=Nh(Dh,e,t,n,r,i),!0;case`pointerover`:var a=i.pointerId;return Oh.set(a,Nh(Oh.get(a)||null,e,t,n,r,i)),!0;case`gotpointercapture`:return a=i.pointerId,kh.set(a,Nh(kh.get(a)||null,e,t,n,r,i)),!0}return!1}function Fh(e){var t=Pt(e.target);if(t!==null){var n=l(t);if(n!==null){if(t=n.tag,t===13){if(t=u(n),t!==null){e.blockedOn=t,St(e.priority,function(){hh(n)});return}}else if(t===31){if(t=d(n),t!==null){e.blockedOn=t,St(e.priority,function(){hh(n)});return}}else if(t===3&&n.stateNode.current.memoizedState.isDehydrated){e.blockedOn=n.tag===3?n.stateNode.containerInfo:null;return}}}e.blockedOn=null}function Ih(e){if(e.blockedOn!==null)return!1;for(var t=e.targetContainers;0<t.length;){var n=bh(e.nativeEvent);if(n===null){n=e.nativeEvent;var r=new n.constructor(n.type,n);xn=r,n.target.dispatchEvent(r),xn=null}else return t=Ft(n),t!==null&&mh(t),e.blockedOn=n,!1;t.shift()}return!0}function Lh(e,t,n){Ih(e)&&n.delete(t)}function Rh(){wh=!1,Th!==null&&Ih(Th)&&(Th=null),Eh!==null&&Ih(Eh)&&(Eh=null),Dh!==null&&Ih(Dh)&&(Dh=null),Oh.forEach(Lh),kh.forEach(Lh)}function zh(e,n){e.blockedOn===n&&(e.blockedOn=null,wh||(wh=!0,t.unstable_scheduleCallback(t.unstable_NormalPriority,Rh)))}var Bh=null;function Vh(e){Bh!==e&&(Bh=e,t.unstable_scheduleCallback(t.unstable_NormalPriority,function(){Bh===e&&(Bh=null);for(var t=0;t<e.length;t+=3){var n=e[t],r=e[t+1],i=e[t+2];if(typeof r!=`function`){if(Sh(r||n)===null)continue;break}var a=Ft(n);a!==null&&(e.splice(t,3),t-=3,nc(a,{pending:!0,data:i,method:n.method,action:r},r,i))}}))}function Hh(e){function t(t){return zh(t,e)}Th!==null&&zh(Th,e),Eh!==null&&zh(Eh,e),Dh!==null&&zh(Dh,e),Oh.forEach(t),kh.forEach(t);for(var n=0;n<Ah.length;n++){var r=Ah[n];r.blockedOn===e&&(r.blockedOn=null)}for(;0<Ah.length&&(n=Ah[0],n.blockedOn===null);)Fh(n),n.blockedOn===null&&Ah.shift();if(n=(e.ownerDocument||e).$$reactFormReplay,n!=null)for(r=0;r<n.length;r+=3){var i=n[r],a=n[r+1],o=i[Tt]||null;if(typeof a==`function`)o||Vh(n);else if(o){var s=null;if(a&&a.hasAttribute(`formAction`)){if(i=a,o=a[Tt]||null)s=o.formAction;else if(Sh(i)!==null)continue}else s=o.action;typeof s==`function`?n[r+1]=s:(n.splice(r,3),r-=3),Vh(n)}}}function Uh(){function e(e){e.canIntercept&&e.info===`react-transition`&&e.intercept({handler:function(){return new Promise(function(e){return i=e})},focusReset:`manual`,scroll:`manual`})}function t(){i!==null&&(i(),i=null),r||setTimeout(n,20)}function n(){if(!r&&!navigation.transition){var e=navigation.currentEntry;e&&e.url!=null&&navigation.navigate(e.url,{state:e.getState(),info:`react-transition`,history:`replace`})}}if(typeof navigation==`object`){var r=!1,i=null;return navigation.addEventListener(`navigate`,e),navigation.addEventListener(`navigatesuccess`,t),navigation.addEventListener(`navigateerror`,t),setTimeout(n,100),function(){r=!0,navigation.removeEventListener(`navigate`,e),navigation.removeEventListener(`navigatesuccess`,t),navigation.removeEventListener(`navigateerror`,t),i!==null&&(i(),i=null)}}}function Wh(e){this._internalRoot=e}Gh.prototype.render=Wh.prototype.render=function(e){var t=this._internalRoot;if(t===null)throw Error(s(409));var n=t.current;dh(n,jd(),e,t,null,null)},Gh.prototype.unmount=Wh.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var t=e.containerInfo;dh(e.current,2,null,e,null,null),zd(),t[Et]=null}};function Gh(e){this._internalRoot=e}Gh.prototype.unstable_scheduleHydration=function(e){if(e){var t=xt();e={blockedOn:null,target:e,priority:t};for(var n=0;n<Ah.length&&t!==0&&t<Ah[n].priority;n++);Ah.splice(n,0,e),n===0&&Fh(e)}};var Kh=r.version;if(Kh!==`19.3.1`)throw Error(s(527,Kh,`19.3.1`));P.findDOMNode=function(e){var t=e._reactInternals;if(t===void 0)throw typeof e.render==`function`?Error(s(188)):(e=Object.keys(e).join(`,`),Error(s(268,e)));return e=p(t),e=e===null?null:m(e),e=e===null?null:e.stateNode,e};var qh={bundleType:0,version:`19.3.1`,rendererPackageName:`react-dom`,currentDispatcherRef:N,reconcilerVersion:`19.3.1`};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<`u`){var Jh=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Jh.isDisabled&&Jh.supportsFiber)try{Ze=Jh.inject(qh),Qe=Jh}catch{}}e.createRoot=function(e,t){if(!c(e))throw Error(s(299));var n=!1,r=``,i=Tc,a=Ec,o=Dc;return t!=null&&(!0===t.unstable_strictMode&&(n=!0),t.identifierPrefix!==void 0&&(r=t.identifierPrefix),t.onUncaughtError!==void 0&&(i=t.onUncaughtError),t.onCaughtError!==void 0&&(a=t.onCaughtError),t.onRecoverableError!==void 0&&(o=t.onRecoverableError)),t=lh(e,1,!1,null,null,n,r,null,i,a,o,Uh),e[Et]=t.current,Wf(e),new Wh(t)}})),c=/* @__PURE__ */ e(((e,t)=>{function n(){if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<`u`&&typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE==`function`)try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(n)}catch(e){console.error(e)}}n(),t.exports=s()})),l=i(),u=c();let d={hydro:`Hydro`,hoj:`HOJ`,syncoj:`SyncOJ`,hustoj:`HUSTOJ`,qduoj:`QDUOJ`,luogu:`洛谷`,uoj:`UOJ`,domjudge:`DOMjudge`,dmoj:`DMOJ`},f={background:`题目背景`,explanation:`样例解释`,bigSamples:`大样例`,table:`测试点表格`,limits:`时间与空间限制`,notes:`说明与提示`},p={hydro:`Hydro`,hoj:`HOJ`,syncoj:`SyncOJ`,domjudge:`DOMjudge`,qduoj:`QDUOJ`,uoj:`UOJ`},m={data:`重造数据`,validate:`校验数据`,verify:`验题`,stress:`对拍`,check:`检查题目`},h={hydro:[`oi`,`ioi`,`acm`],hoj:[`oi`,`acm`],syncoj:[],domjudge:[`acm`],qduoj:[`oi`,`acm`],uoj:[`oi`,`ioi`]},g={code:`代码模板`,editorial:`题解模板`,statement:`题面模板`,requirements:`出题要求`,misleading:`误导向提示词`,contest:`比赛说明`},_=[`c++14`,`c++17`,`c++20`,`c++23`,`c++26`],v=[`O0`,`O1`,`O2`,`O3`],y={java:`Java`,kotlin:`Kotlin`,python:`Python`},b={red:{label:`红`,hue:25},coral:{label:`橙红`,hue:40},orange:{label:`橙`,hue:58},amber:{label:`琥珀`,hue:78},yellow:{label:`黄`,hue:100},lime:{label:`黄绿`,hue:125},green:{label:`绿`,hue:150},teal:{label:`蓝绿`,hue:175},cyan:{label:`青`,hue:200},sky:{label:`天蓝`,hue:225},blue:{label:`蓝`,hue:255},indigo:{label:`靛蓝`,hue:280},violet:{label:`紫`,hue:300},magenta:{label:`洋红`,hue:325},rose:{label:`玫红`,hue:355},gray:{label:`灰`,hue:null}},x={traditional:`传统题`,spj:`特殊评测`,interactive:`交互题`};function S(e){let t=new Set(e.map(e=>e.id)),n=1;for(;t.has(`contest-${n}`);)n+=1;return`contest-${n}`}function C(e,t){let n=/* @__PURE__ */ new Map;for(let r of e)if(r.id!==t)for(let e of new Set(r.problems))n.set(e,[...n.get(e)??[],r.title]);return n}function w({count:e,min:t,max:n,level:r,tags:i=[]}){return`${e} 道${r===void 0?t===void 0&&n===void 0?``:t===n?`，难度 ${t}`:n===void 0?`，难度 ${t} 以上`:t===void 0?`，难度 ${n} 以下`:`，难度 ${t}–${n}`:`，难度 ${r}`}${i.length===0?``:`，知识点 ${i.join(`或`)}`}`}let T=e=>e.replace(/\s+/g,``).toLowerCase();function E(e){let t=new Map(e.flatMap(({name:e,aliases:t})=>[e,...t].map(t=>[T(t),e])));return e=>t.get(T(e))??e.trim()}function D(e,{missing:t,skipped:n}){if(t===0)return``;let r=[[n.used,`在其他比赛中用过`],[n.unfinished,`缺少题面、标程或数据`],[n.unrated,`没有填写难度`],[n.taken,`已选入其他组`]].filter(([e])=>e!==0).map(([e,t])=>`${e} 道${t}`);return`「${w(e)}」还差 ${t} 道${r.length===0?`，没有更多符合条件的题目`:`。另有 ${r.join(`，`)}`}`}let ee=`/algohone/api`,O=`${ee}/katex/katex.css`,k=15e3,A=18e4,j={judge:66e4,validate:66e4,stress:66e4,generate:186e4,doctor:42e4,build:66e4,"blind-export":66e4,"syncoj-publish":96e4,"oj-compare":96e4,verify:186e4,"contest-build":186e4,"contest-solutions":66e4,"contest-analyze":198e4,"update-install":9e5,"git-push":72e4};function te(e){return e instanceof Error?e.name===`AbortError`?`请求超时或已取消`:e.message||e.name:typeof e==`string`?e:`未知网络错误`}function ne(e){return typeof e==`object`&&!!e}function re(e){if(ne(e)&&typeof e.ok==`boolean`){if(e.ok===!1)return typeof e.error==`string`?{ok:!1,error:e.error}:void 0;if(`value`in e)return{ok:!0,value:e.value}}}async function M(e,t,n){let r=typeof AbortController==`function`?new AbortController:void 0,i=r===void 0?void 0:setTimeout(()=>r.abort(),n);try{let n=await fetch(ee+e,{cache:`no-store`,headers:{accept:`application/json`},...t,...r===void 0?{}:{signal:r.signal}}),i=await n.text(),a;try{a=i.length>0?JSON.parse(i):void 0}catch{a=void 0}let o=re(a);if(o===void 0){let e=i.trim().slice(0,240),t=e.length>0?`：${e}`:``;return{ok:!1,error:`宿主返回了无法识别的响应（HTTP ${n.status}）${t}`}}return o.ok?n.ok?{ok:!0,value:o.value}:{ok:!1,error:`宿主返回 HTTP ${n.status} ${n.statusText}`.trim()}:{ok:!1,error:o.error}}catch(e){return{ok:!1,error:te(e)}}finally{i!==void 0&&clearTimeout(i)}}function ie(){return M(`/state`,{method:`GET`},k)}function ae(e){return M(`/statement?dir=${encodeURIComponent(e)}`,{method:`GET`},k)}function oe(e){return M(`/files?dir=${encodeURIComponent(e)}`,{method:`GET`},k)}function se(e,t){return M(`/file?${new URLSearchParams({dir:e,path:t}).toString()}`,{method:`GET`},k)}function ce(e){return M(`/preset?id=${encodeURIComponent(e)}`,{method:`GET`},k)}function le(e){return M(`/checks?dir=${encodeURIComponent(e)}`,{method:`GET`},k)}function ue(){return M(`/publish`,{method:`GET`},k)}function de(){return M(`/inbox`,{method:`GET`},k)}function fe(){return M(`/batch`,{method:`GET`},k)}function pe(){return M(`/verify`,{method:`GET`},k)}function me(e){return M(`/analysis?id=${encodeURIComponent(e)}`,{method:`GET`},k)}function he(){return M(`/scores`,{method:`GET`},k)}function ge(){return M(`/git`,{method:`GET`},A)}function _e(e){return M(`/git-versions?dir=${encodeURIComponent(e)}`,{method:`GET`},k)}function N(e,t){return M(`/git-diff?${new URLSearchParams({dir:e,...t===void 0?{}:{version:t}}).toString()}`,{method:`GET`},k)}function P(e){return M(`/import`,{method:`POST`,headers:{"content-type":`application/zip`},body:e},96e4)}function ve(e){return M(`/action`,{method:`POST`,headers:{"content-type":`application/json`},body:JSON.stringify(e)},j[e.kind]??A)}
/**
* @license React
* react-jsx-runtime.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var ye=/* @__PURE__ */ e((e=>{var t=Symbol.for(`react.transitional.element`),n=Symbol.for(`react.fragment`);function r(e,n,r){var i=null;if(r!==void 0&&(i=``+r),n.key!==void 0&&(i=``+n.key),`key`in n)for(var a in r={},n)a!==`key`&&(r[a]=n[a]);else r=n;return n=r.ref,{$$typeof:t,type:e,key:i,ref:n===void 0?null:n,props:r}}e.Fragment=n,e.jsx=r,e.jsxs=r})),F=(/* @__PURE__ */ e(((e,t)=>{t.exports=ye()})))();let be=`在浏览器中登录后，按 F12 打开「网络」并刷新页面，右键任一请求，选择「复制为 cURL」，整段粘贴到这里。只复制 Cookie 也可以，会自动识别。`,xe={hydro:be,hoj:`在浏览器中登录后，按 F12 打开「网络」并刷新页面，右键网址含 /api/ 的请求，选择「复制为 cURL」，整段粘贴到这里，会自动识别。登录状态一天后失效。`,syncoj:`在 SyncOJ 的「评测」→「题目」卡片 →「访问令牌」中签发，粘贴到这里。`,domjudge:`${be}约半小时不用就会失效，经常使用时建议用账号密码。`,qduoj:`${be}开启了两步验证的账号只能用这种方式。`,uoj:be},I=`密码只用来登录这一次，不保存。`,Se={hydro:I,hoj:`${I}HOJ 的登录状态一天后失效，到时需要重新登录。`,syncoj:`${I}登录时签发一个 7 天有效、可用于全部场次的访问令牌，可以在 SyncOJ 中吊销。`,domjudge:`DOMjudge 的登录状态很快失效，所以密码会留在内存中，每次使用时重新登录，不写入磁盘。`,qduoj:I,uoj:I};function Ce(e,t){return t===`password`?Se[e]:xe[e]}function we(e,t){return e===`syncoj`?`SYNCOJ_TOKEN`:`${e.toUpperCase()}_${t===`password`?`PASSWORD`:e===`hoj`?`TOKEN`:`COOKIE`}`}let Te=`粘贴登录信息`;function Ee(e){return/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-switch`,role:`group`,"aria-label":`登录方式`,children:[`password`,`token`].map(t=>/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,"aria-pressed":e.value===t,onClick:()=>e.onChange(t),children:t===`password`?`账号密码`:Te},t))})}function De(e){let{mode:t,value:n,onChange:r,placeholder:i}=e;return/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:t===`password`?`密码`:Te}),t===`password`?/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`password`,autoComplete:`off`,value:n,placeholder:i,onChange:e=>r(e.target.value)}):/* @__PURE__ */ (0,F.jsx)(`textarea`,{className:`aho-input aho-textarea aho-masked`,rows:2,autoComplete:`off`,spellCheck:!1,value:n,placeholder:i,onChange:e=>r(e.target.value)})]})}async function Oe(e,t,n,r){let i=`登录 ${t.name||p[t.kind]}`;return n===`password`?e(`oj-login:${t.id}`,i,{kind:`oj-sign-in`,id:t.id,password:r}):await e(`oj-credential:${t.id}`,i,{kind:`oj-credential-set`,id:t.id,value:r,token:!0})&&await e(`oj-login:${t.id}`,i,{kind:`oj-login`,id:t.id})}function ke(e){let{profile:t,run:n}=e,[r,i]=(0,l.useState)(t.user===``?`token`:`password`),[a,o]=(0,l.useState)(t.user),[s,c]=(0,l.useState)(``),u=r===`password`,d=async()=>{let i=u?a.trim():t.user,o=i===t.user?t:{...t,user:i,credentialEnv:t.user===``?t.credentialEnv.replace(we(t.kind,`token`),we(t.kind,`password`)):t.credentialEnv};c(``),(o===t||await n(`oj-save:${t.id}`,`保存 OJ 连接 ${t.name}`,{kind:`oj-save`,profile:o}))&&await Oe(n,o,r,s)&&e.onSaved?.()};return/* @__PURE__ */ (0,F.jsxs)(`form`,{className:`aho-sign-in`,onSubmit:e=>{e.preventDefault(),d()},children:[/* @__PURE__ */ (0,F.jsx)(Ee,{value:r,onChange:e=>{i(e),c(``)}}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[u?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`用户名`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,autoComplete:`off`,value:a,onChange:e=>o(e.target.value)})]}):null,/* @__PURE__ */ (0,F.jsx)(De,{mode:r,value:s,onChange:c}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:e.disabled||s.trim()===``||u&&a.trim()===``,children:`登录`}),e.children]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:Ce(t.kind,r)})]})}let Ae={write:`去补齐`,verify:`去验题`,publish:`去发布`,update:`去更新`,done:`查看`};function je(e){return e.stages.filter(e=>!e.done&&e.label!==`打包`).map(e=>e.label)}function Me(e,t){return e.publications.filter(e=>t.some(t=>t.id===e.profileId&&t.base===e.base))}function Ne(e,t){if(je(e).some(e=>e!==`题解`))return`write`;let n=Me(e,t),r=n.some(e=>e.stale);return n.length>0&&!r?`done`:e.verified===`ok`?r?`update`:`publish`:`verify`}function Pe(e,t){let n=je(e),r=Ne(e,t);if(r===`write`)return`缺${n.slice(0,3).join(`、`)}${n.length>3?`等`:``}`;if(r===`verify`)return e.verified===`none`?`待验题`:e.verified===`failed`?`验题未通过`:e.verified===`pending`?`验题待复测`:`需要重新验题`;let i=n.includes(`题解`)?`，缺题解`:``;return`${r===`publish`?`可发布`:r===`update`?`改动未更新到 OJ`:`已发布`}${i}`}function Fe(e,t){let n=Me(e,t);return[...e.stages.filter(e=>e.label!==`打包`),{label:`验题`,done:e.verified===`ok`},{label:`发布`,done:n.length>0&&n.every(e=>!e.stale)}]}function Ie(e){let t=je(e),n=e.verified===`failed`&&t.every(e=>e===`题解`)?`最近一次验题没有通过，请找出原因并修正`:`请补齐${t.join(`、`)}`;return`使用 algohone 技能继续制作题目 ${e.path}。${n}，完成后检查题目并重新验题。`}function Le(e,t,n){return`使用 algohone 技能制作题目 ${e}，题名是「${t}」。目录、spec.json 与模板文件已经生成，请按 spec.json 中的类型、难度、知识点与限制，写好题面、标程、数据、样例和题解，完成后检查题目并验题。${n.trim()===``?``:`\n\n我的想法：${n.trim()}`}`}function Re(e,t){return t?`使用 algohone 技能，按误导向样例解释的规范与提示词，重写题目 ${e.path} 的样例解释。没有自然的错解时不要硬写，告诉我原因。写完后填写 statement.trap，在题解中点明这个陷阱，再重新验题并检查题目。`:`使用 algohone 技能，把题目 ${e.path} 的样例解释改写成普通的解释，不再引向错误做法，并删去题解中关于这个陷阱的说明与 spec.json 的 statement.trap。`}function ze(e,t){let n=t.map(e=>`${e.label}（${e.key}）`).join(`、`),r=t.some(e=>e.key===`blind`)?`盲审要先做：导出题面，交给没有看过这道题的独立审题者，你自己不能代审；${t.length>1?`保存以后再审查其余几项。`:`保存以后再与标程和现有设置对照。`}`:``;return`使用 algohone 技能审查题目 ${e.path}，只审查这几项：${n}。先读 specs/problem-review.md，${r}审查后保存结果并告诉我结论。只提建议，没有得到我的同意不要改动题目。`}function Be(e,t){return`使用 algohone 技能，按上次审查的意见修改题目 ${e.path}，范围是${t.map(e=>e.label).join(`、`)}。先列出准备改动的地方，等我确认后再改；改完检查题目、重新验题，并重新审查改动过的项。`}let Ve={viewBox:`0 0 16 16`,fill:`none`,stroke:`currentColor`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0},He={...Ve,strokeWidth:1.2};function Ue({size:e=14,children:t}){return/* @__PURE__ */ (0,F.jsx)(`svg`,{...Ve,width:e,height:e,strokeWidth:`1.4`,children:t})}function We(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M13.4 8a5.4 5.4 0 1 1-1.6-3.8`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M13.4 2.6v2.5h-2.5`})]})}function Ge(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M3.2 8.4 6.4 11.6 12.8 4.6`})})}function Ke(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 1.9 14 5.2v6.2L8 14.7 2 11.4V5.2z`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2 5.2 8 8.5l6-3.3`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 8.5v6.2`})]})}function qe(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M4.8 3.2 12.6 8l-7.8 4.8z`})})}function Je(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2 3.6h4l1.5 1.6h6.5v7.2H2z`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2 6.2h12`})]})}function Ye(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 3v10M3 8h10`})})}function Xe(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2.8 4.7h10.4`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M6 4.7V3.1h4v1.6`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M4.2 4.7l.6 8.2h6.4l.6-8.2`})]})}function Ze(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M5.6 2.2v3.1M10.4 2.2v3.1`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M3.4 5.3h9.2v1.9a4.6 4.6 0 0 1-9.2 0z`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 12.1v1.9`})]})}function Qe(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6`})})}function $e(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`1.9`,y:`2.6`,width:`12.2`,height:`10.8`,rx:`1.8`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M4.4 6.2 6.4 8l-2 1.8`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8.2 9.8h3.2`})]})}function et(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`8`,cy:`8`,r:`6.1`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M6.2 6.1a1.85 1.85 0 1 1 2.7 1.65c-.55.32-.9.85-.9 1.6`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 11.9h.01`})]})}function tt(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M5 2.6h6v3.3a3 3 0 0 1-6 0z`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M5 3.8H3.2v1.1a3 3 0 0 0 1.9 2.7M11 3.8h1.8v1.1a3 3 0 0 1-1.9 2.7`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 8.9v2.4M5.8 13.4h4.4`})]})}function nt(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`2.4`,y:`2.4`,width:`11.2`,height:`11.2`,rx:`1.8`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2.4 6h11.2M7 6v7.6`})]})}function rt(e){return/* @__PURE__ */ (0,F.jsxs)(`svg`,{...He,width:e.size??16,height:e.size??16,children:[/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`2`,y:`2`,width:`5`,height:`5`,rx:`1.1`}),/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`9`,y:`2`,width:`5`,height:`5`,rx:`1.1`}),/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`2`,y:`9`,width:`5`,height:`5`,rx:`1.1`}),/* @__PURE__ */ (0,F.jsx)(`rect`,{x:`9`,y:`9`,width:`5`,height:`5`,rx:`1.1`})]})}function it(e){return/* @__PURE__ */ (0,F.jsx)(`svg`,{...He,width:e.size??16,height:e.size??16,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M3 4.5h2M6.5 4.5h6.5M3 8h2M6.5 8h6.5M3 11.5h2M6.5 11.5h6.5`})})}function at(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M9.8 3.4 5.2 8l4.6 4.6`})})}function ot(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2.6 7.4 8 2.9l5.4 4.5v5.7H2.6z`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M6.5 13.1V9.4h3v3.7`})]})}function st(e){return/* @__PURE__ */ (0,F.jsx)(Ue,{...e,children:/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M14 2 7.2 8.8M14 2l-4.4 12-2.4-5.2L2 6.4 14 2Z`})})}function ct(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 10.6V2.8M4.8 6 8 2.8 11.2 6`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2.8 10.8v2.4h10.4v-2.4`})]})}function lt(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M8 2.8v7.8M4.8 7.4 8 10.6l3.2-3.2`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M2.8 13.2h10.4`})]})}function ut(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M1.5 8S4 3.6 8 3.6 14.5 8 14.5 8 12 12.4 8 12.4 1.5 8 1.5 8z`}),/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`8`,cy:`8`,r:`2`})]})}function dt(e){return/* @__PURE__ */ (0,F.jsxs)(Ue,{...e,children:[/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`4.5`,cy:`3.5`,r:`1.8`}),/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`4.5`,cy:`12.5`,r:`1.8`}),/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`11.5`,cy:`5.5`,r:`1.8`}),/* @__PURE__ */ (0,F.jsx)(`path`,{d:`M4.5 5.3v5.4M11.5 7.3c0 2.2-2.6 2.4-4.4 2.8-1.2.3-2 .5-2.6 1`})]})}function ft(){let[e,t]=(0,l.useState)(/* @__PURE__ */ new Set),n=(0,l.useRef)(null),r=(0,l.useCallback)(e=>{n.current=null,t(new Set(e))},[]);return{picked:e,toggle:(0,l.useCallback)((e,r=[])=>{let i=[r.indexOf(n.current??e),r.indexOf(e)],a=i.includes(-1)?[e]:r.slice(Math.min(...i),Math.max(...i)+1);n.current=e,t(t=>{let n=new Set(t);for(let r of a)t.has(e)?n.delete(r):n.add(r);return n})},[]),set:r}}let pt=(0,l.memo)(function(e){let{item:t,active:n,onTick:r}=e;return/* @__PURE__ */ (0,F.jsxs)(`li`,{className:e.ticked===void 0?void 0:e.ticked?`has-tick is-ticked`:`has-tick`,children:[e.ticked===void 0?null:/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,"aria-label":`选择 ${t.title}`,checked:e.ticked,onChange:e=>r?.(t.key,e.nativeEvent.shiftKey)}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:n?`aho-item is-active`:`aho-item`,"aria-current":n?`true`:void 0,onClick:()=>e.onSelect(t.key),children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-item-line`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-item-title`,title:t.title,children:t.title}),t.meta===void 0?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-item-meta`,children:t.meta})]}),t.extra]})]})});function mt(e){let[t,n]=(0,l.useState)(e.startOpen===!0);e.forceOpen===!0&&!t&&n(!0);let r=t||e.forceOpen===!0,i=(0,l.useRef)(null),{onSelect:a,selected:o}=e,s=(0,l.useCallback)(e=>{a(e),n(!0)},[a]),{ticks:c,items:u}=e,d=(0,l.useRef)(u);d.current=u;let f=c?.toggle,p=(0,l.useCallback)((e,t)=>f?.(e,t?d.current.map(e=>e.key):void 0),[f]);return(0,l.useLayoutEffect)(()=>{i.current?.scrollTo(0,0)},[o]),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:r?`aho-split is-open`:`aho-split`,children:[/* @__PURE__ */ (0,F.jsxs)(`aside`,{className:`aho-list-pane`,"aria-label":e.label,children:[e.top,e.items.length===0?e.empty:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-items`,children:e.items.map(t=>/* @__PURE__ */ (0,F.jsx)(pt,{item:t,active:t.key===o,onSelect:s,ticked:e.ticks?.picked.has(t.key),onTick:e.ticks===void 0?void 0:p},t.key))})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-detail`,ref:i,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn ghost aho-back`,onClick:()=>{n(!1),e.onBack?.()},children:[/* @__PURE__ */ (0,F.jsx)(at,{size:13}),`返回列表`]}),e.children]})]})}function ht(){let e=(0,l.useRef)(null),t=(0,l.useCallback)(()=>{let t=e.current,n=t?.parentElement?.querySelector(`:scope > .is-active`);if(!t||!n)return;let r=t.offsetWidth===0;r&&(t.style.transition=`none`),t.style.width=`${n.offsetWidth}px`,t.style.height=`${n.offsetHeight}px`,t.style.transform=`translate(${n.offsetLeft}px, ${n.offsetTop}px)`,r&&(t.offsetWidth,t.style.transition=``)},[]);return(0,l.useLayoutEffect)(t),(0,l.useLayoutEffect)(()=>{let n=e.current?.parentElement;if(!n||typeof ResizeObserver!=`function`)return;let r=new ResizeObserver(t);r.observe(n);for(let e of n.querySelectorAll(`:scope > button`))r.observe(e);return()=>r.disconnect()},[t]),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-highlight`,ref:e,"aria-hidden":`true`})}function gt(e){return/* @__PURE__ */ (0,F.jsxs)(`header`,{className:`aho-detail-head`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-detail-name`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:e.title}),e.note===void 0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{children:e.note})]}),e.children===void 0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:e.children})]})}function _t(e){let t=e.steps.filter(e=>e.done).length;return/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-segments`,role:`progressbar`,"aria-label":e.label,"aria-valuemin":0,"aria-valuemax":e.steps.length,"aria-valuenow":t,children:e.steps.map(e=>/* @__PURE__ */ (0,F.jsx)(`span`,{className:e.done?`is-done`:void 0,title:`${e.label}：${e.done?`已完成`:`未完成`}`},e.label))})}function vt(e){let t=e.total===0?0:e.value/e.total*100;return/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-ring`,"aria-hidden":`true`,children:[/* @__PURE__ */ (0,F.jsxs)(`svg`,{viewBox:`0 0 40 40`,children:[/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`20`,cy:`20`,r:`17`}),/* @__PURE__ */ (0,F.jsx)(`circle`,{cx:`20`,cy:`20`,r:`17`,pathLength:100,strokeDasharray:`${t} 100`,transform:`rotate(-90 20 20)`})]}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.text})]})}function yt(e){return/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-dot is-${e.tone}`,"aria-hidden":`true`})}let bt={changed:`修改`,added:`新增`,removed:`删除`};function xt(e){let t=e.slice(0,10).join(`、`);return e.length>10?`${t} 等 ${e.length} 个文件`:`${t}，共 ${e.length} 个文件`}function St(e){let{change:t}=e,n=t.kind===`changed`&&(t.remote!==``||t.local!==``)?`线上 ${t.remote||`空`}，本地 ${t.local||`空`}`:t.local;return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.area===t.name?t.name:`${t.area}：${t.name}`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:n}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-warn`,children:bt[t.kind]}),t.detail.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-diff`,children:[/* @__PURE__ */ (0,F.jsx)(`summary`,{children:`查看改动`}),/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre`,children:t.detail.join(`
`)})]})]})}function Ct(e){let{profile:t,problem:n,pid:r,disabled:i}=e,[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)(!1),u={dir:n.path,profileId:t.id,pid:r},d=()=>{o(null),c(!1)},f=()=>{d(),e.run(`oj-compare:${n.path}`,`核对 ${t.name} 上的 ${n.name}`,{kind:`oj-compare`,...u},e=>o(e.comparison??null))},p=r=>{d(),e.run(`oj-update:${n.path}`,`更新 ${t.name} 上的 ${n.name}`,{kind:`oj-update`,...u,expect:r,deleteExtra:s})};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:i,onClick:f,children:`核对线上题目`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`已经发布过的题目：取回线上内容与本地比较，不改动线上；有差异时可以更新。`})]}),a===null?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:a.same?`aho-hint aho-ok`:`aho-hint`,children:[a.same?`${a.pid} 与本地一致，核对了 ${a.checked} 个文件`:`${a.pid} 有 ${a.changes.length} 处与本地不同，更新会用本地内容覆盖线上`,a.facts.map(e=>`，${e.label} ${e.value}`).join(``)]}),a.changes.length===0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:a.changes.map(e=>/* @__PURE__ */ (0,F.jsx)(St,{change:e},`${e.area} ${e.name}`))}),a.warnings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),a.extras.length===0?null:a.extrasRemoved?/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`线上多出测试数据 `,xt(a.extras),a.same?``:`，更新时会一并删除`]}):/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-banner is-warn`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:s,disabled:i,onChange:e=>c(e.target.checked)}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`同时删除线上多出的测试数据：`,xt(a.extras)]})]}),a.same&&!s?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:i,onClick:()=>p(a.fingerprint),children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认更新`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`更新前会备份线上内容。编号、可见性与提交记录不变，已有提交不会自动重测。`})]})]})]})}function wt(e){return e instanceof Error?e.message||e.name:String(e)}function Tt(e){let t=new Date(e);return Number.isNaN(t.getTime())?e:t.toLocaleString(`zh-CN`,{hour12:!1})}function Et(e){let t=e.lastIndexOf(`/`);return{folder:t<0?`根目录`:e.slice(0,t),title:e.slice(t+1)}}function Dt(e,t){let n=e.problems??[],r=n.filter(e=>t.find(t=>t.name===e)?.stages.find(e=>e.label===`打包`)?.done===!0).length;return`${n.length} 道题，${r} 道已打包`}let Ot={draft:`未开始`,running:`进行中`,frozen:`封榜`,closed:`已结束`,finished:`已结束`};function kt(e){return Ot[e.status]??e.status}function At(e){let{profile:t,source:n,disabled:r}=e,[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(0),[c,u]=(0,l.useState)(``),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(!1),[h,g]=(0,l.useState)(!1),_=`dir`in n,v=_?{dir:n.dir,ident:c.trim()}:{plan:n.plan},y=(d?.problems??[]).filter(e=>e.exists).map(e=>e.ident),b=d?.inProgress===!0,x=d!==null&&(y.length===0||p)&&(!b||h),S=r||!e.configured,C=()=>{f(null),m(!1),g(!1)};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[e.children,/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`场次`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:o,disabled:S||i===null,onChange:e=>{s(Number(e.target.value)),C()},children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:0,children:i===null?`先读取场次`:i.length===0?`还没有场次`:`请选择`}),(i??[]).map(e=>/* @__PURE__ */ (0,F.jsxs)(`option`,{value:e.id,children:[e.name,`（`,kt(e),`）`]},e.id))]})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:i===null?`aho-btn primary`:`aho-btn`,disabled:S,onClick:()=>{C(),e.run(`syncoj-contests:${t.id}`,`读取场次 ${t.name}`,{kind:`syncoj-contests`,id:t.id},e=>{if(e.contests===void 0)return;let t=e.contests;a(t),s(e=>t.some(t=>t.id===e)?e:0)})},children:i===null?`读取场次`:`刷新场次`}),_?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`题目标识`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:c,disabled:r,onChange:e=>{u(e.target.value),C()},placeholder:`使用题目目录名`})]}):null,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:o!==0&&d===null?`aho-btn primary`:`aho-btn`,disabled:S||o===0,onClick:()=>{C(),e.run(`syncoj-preview:${n.name}`,`预演发布 ${n.name}`,{kind:`syncoj-publish`,profileId:t.id,contestId:o,...v,dryRun:!0},e=>f(e.preview??null))},children:`预演`})]}),d===null?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`将写入场次「`,d.contest.name,`」（`,b?`进行中`:kt(d.contest),`）`]}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows is-boxed`,children:d.problems.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{children:[e.ident,` `,e.title]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:[e.kind,...e.timeMs===null?[]:[`${e.timeMs} ms`],...e.memoryMb===null?[]:[`${e.memoryMb} MB`],`${e.cases} 个测试点`,`${e.score} 分`,...e.warnings].join(`，`)}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:e.exists?`aho-warn`:`aho-ok`,children:e.exists?`覆盖`:`新建`})]},e.key))}),d.reminders.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),d.notes.length===0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:d.notes.join(`；`)}),y.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-banner is-warn`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:p,disabled:r,onChange:e=>m(e.target.checked)}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`覆盖场次中已有的 `,y.join(`、`),`，原来的数据与评测设置会被替换`]})]}),b?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-banner is-warn`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:h,disabled:r,onChange:e=>g(e.target.checked)}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:`这个场次正在进行，仍要修改题目`})]}):null,/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:S||!x,onClick:()=>{C(),e.run(`syncoj-publish:${n.name}`,`发布 ${n.name}`,{kind:`syncoj-publish`,profileId:t.id,contestId:o,...v,overwrite:p,running:h,dryRun:!1})},children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认发布`]})})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:e.configured?`先选场次并预演，再确认发布。预演会上传题目包供 SyncOJ 核对，不改动场次。`:`此连接还没有登录，请先在下面登录。`}),e.configured?null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:t,disabled:r,run:e.run})]})}function jt(e){return/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`连接`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:e.value,disabled:e.disabled,onChange:t=>e.onChange(t.target.value),children:e.profiles.map(e=>/* @__PURE__ */ (0,F.jsxs)(`option`,{value:e.id,children:[e.name||e.id,`（`,p[e.kind],`）`]},e.id))})]})}function Mt(e){let{problem:t,disabled:n}=e,{profiles:r,activeProfileId:i}=e.state.oj,[a,o]=(0,l.useState)(()=>Me(t,r).find(e=>e.stale)?.profileId??(i||(r[0]?.id??``))),[s,c]=(0,l.useState)(!1),[u,d]=(0,l.useState)(``),[f,p]=(0,l.useState)(!0),[m,h]=(0,l.useState)(!1),g=r.find(e=>e.id===a);if(g===void 0)return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`还没有可用的 OJ 连接。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onConnect,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新增连接`]})]});let _=e.state.credentials[g.id]?.configured===!0,v=g.kind===`uoj`,y=e=>({kind:`publish`,dir:t.path,profileId:g.id,pid:v?``:u.trim(),hidden:f,dryRun:e}),b=/* @__PURE__ */ (0,F.jsx)(jt,{profiles:r,value:g.id,disabled:n,onChange:e=>{o(e),h(!1)}});if(g.kind===`syncoj`)return/* @__PURE__ */ (0,F.jsx)(At,{profile:g,source:{dir:t.path,name:t.name},configured:_,disabled:n,run:e.run,children:b},`${g.id} ${t.path}`);let x=Me(t,[g])[0];return x!==void 0&&!s?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[b,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,disabled:n,onClick:()=>c(!0),children:`重新发布一份`})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:x.stale?`aho-hint aho-warn`:`aho-hint aho-ok`,children:[x.pid===``?`已发布，编号由 OJ 分配`:`已发布，编号 ${x.pid}`,x.at===void 0?``:`（${Tt(x.at)}）`,x.stale?x.at===void 0?`。上次核对时本地与线上不同，请核对后更新。`:`。之后本地有改动，请核对后更新。`:`。本地没有新的改动。`]}),_?null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:g,disabled:n,run:e.run}),/* @__PURE__ */ (0,F.jsx)(Ct,{profile:g,problem:t,pid:x.pid,disabled:n||!_,run:e.run},`${g.id} ${t.path}`)]}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[b,/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:v?`已有题目的编号`:`题目编号`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:u,disabled:n,onChange:e=>{d(e.target.value),h(!1)},placeholder:v?`只在核对时填写`:`使用 spec.json 中的 pid`})]}),g.kind===`domjudge`?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:f,disabled:n,onChange:e=>{p(e.target.checked),h(!1)}}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:`对选手隐藏`})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>void e.run(`publish-preview:${t.path}`,`预演发布 ${t.name}`,y(!0)).then(h),children:`预演`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:m?`aho-btn primary`:`aho-btn`,disabled:n||!m||!_,onClick:()=>{h(!1),e.run(`publish:${t.path}`,`发布 ${t.name}`,y(!1)).then(e=>{e&&c(!1)})},children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认发布`]})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[_?`先预演核对标题与编号，再确认发布。预演不会发送任何内容。`:`此连接还没有登录：可以先预演，在下面登录后再发布。`,g.kind===`domjudge`?`题目会进入题库，加入比赛之前参赛队看不到。`:v?`新题目的编号由 UOJ 分配。`:``]}),_?null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:g,disabled:n,run:e.run}),/* @__PURE__ */ (0,F.jsx)(Ct,{profile:g,problem:t,pid:u.trim(),disabled:n||!_||v&&u.trim()===``,run:e.run},`${g.id} ${t.path} ${u.trim()}`)]})}function Nt(e,t){return e===void 0?``:t.find(({min:t,max:n})=>e>=t&&e<=n)?.name??` `}function Pt(e,t,n,r){let i=E(n),a=new Map(n.map(e=>[e.name,e])),o=new Map(r.map(e=>[e.name,e]));return e.map(e=>{let{difficulty:n,tags:r}=e.badges,s=Nt(n,t),c=[...new Set(r.map(i))].map(e=>({name:e,group:o.get(a.get(e)?.group??``)})),l=[e.name,s,...r,...c.flatMap(({name:e,group:t})=>[e,t?.name??``,...a.get(e)?.aliases??[]])];return{problem:e,level:s,topics:c,texts:[...new Set(l.map(T))].filter(e=>e!==``)}})}function Ft({level:e,topics:t,texts:n},r){if(r.levels.size>0&&!r.levels.has(e)||r.topics.size>0&&!t.some(e=>r.topics.has(e.name)))return!1;let i=T(r.text);return n.some(e=>e.includes(i))||r.text.trim().split(/\s+/).every(e=>n.some(t=>t.includes(T(e))))}function It(e,t){let n=/* @__PURE__ */ new Map,r=/* @__PURE__ */ new Map;for(let t of e){let e=/* @__PURE__ */ new Set;for(let{name:r,group:i}of t.topics){let t=i?.name??``,a=n.get(t)??/* @__PURE__ */ new Map;n.set(t,a.set(r,(a.get(r)??0)+1)),e.add(t)}for(let t of e)r.set(t,(r.get(t)??0)+1)}return[...t,void 0].flatMap(e=>{let t=e?.name??``,i=n.get(t);if(i===void 0)return[];let a=[...i].map(([t,n])=>({name:t,group:e,count:n}));return[{key:t,group:e,count:r.get(t),topics:a.sort((e,t)=>t.count-e.count||e.name.localeCompare(t.name,`zh-CN`))}]})}function Lt(e,t,n){return new Set(e.filter(e=>t.has(e.key)).flatMap(e=>{let t=e.topics.filter(e=>n.has(e.name));return(t.length===0?e.topics:t).map(e=>e.name)}))}function Rt(e){let t=18;for(let n of e)t+=n.charCodeAt(0)>255?11.5:7;return t}function zt(e,t){let n=t;for(let[t,r]of e.entries())if(n-=Rt(r),n<(t===e.length-1?0:22))return Math.max(t,1);return e.length}function Bt(e){let t=e===void 0?null:b[e].hue;return t===null?{className:`aho-tag`}:{className:`aho-tag is-colored`,style:{"--aho-hue":t}}}let Vt=null;function Ht(e){let[t,n]=(0,l.useState)(Vt),{current:r}=e.presets;return(0,l.useEffect)(()=>{let e=!0;return ce(r).then(t=>{e&&t.ok&&(Vt=t.value,n(t.value))}),()=>{e=!1}},[r]),t}function Ut(e,t){let n=t.findIndex(t=>t.name===e);return n<0?void 0:t.length===1?0:Math.round(n/(t.length-1)*2)}function Wt(e,t){let n=Ut(e,t);return n===void 0?`aho-tag is-level`:`aho-tag is-level is-tone-${n}`}function Gt({problem:e,level:t}){let{difficulty:n}=e.badges;return t===``?`难度未填`:t===` `?`难度 ${n}`:`${t} ${n}`}function Kt(e,t){return JSON.stringify([Gt(e),Ut(e.level,t),e.topics.map(({name:e,group:t})=>[e,t?.name,t?.color])])}function qt(e){let{entry:t,levels:n}=e,{topics:r}=t,i=Gt(t),a=r.length===0?0:Math.max(zt([i,...r.map(e=>e.name)],190)-1,1),o=r.slice(a);return/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-tags`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:Wt(t.level,n),children:i}),r.slice(0,a).map(({name:e,group:t})=>/* @__PURE__ */ (0,F.jsx)(`span`,{...Bt(t?.color),title:t===void 0?e:`${t.name}：${e}`,children:e},e)),o.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-tags-more`,title:o.map(e=>e.name).join(`、`),children:[`+`,o.length]})]})}let L={levels:/* @__PURE__ */ new Set,groups:/* @__PURE__ */ new Set,topics:/* @__PURE__ */ new Set};function Jt(e,t){let n=new Set(e);return n.delete(t)||n.add(t),n}function Yt(e){let{className:t,style:n}=e.look;return/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`${t} is-choice${e.active?` is-active`:``}`,style:n,"aria-pressed":e.active,onClick:e.onToggle,children:e.children})}function Xt(e){let{index:t,levels:n,counts:r,choice:i,onChange:a}=e,o=/* @__PURE__ */ new Map;for(let{level:e}of t)o.set(e,(o.get(e)??0)+1);let s=[...n.map(({name:e,min:t,max:n})=>({key:e,label:`${e} ${t===n?t:`${t}–${n}`}`})),...o.has(` `)?[{key:` `,label:`未分级`}]:[],...o.has(``)?[{key:``,label:`未填`}]:[]],c=({key:e,topics:t})=>{let n=new Set(t.map(e=>e.name));a({...i,groups:Jt(i.groups,e),topics:new Set([...i.topics].filter(e=>!n.has(e)))})};return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-tag-filter`,role:`group`,"aria-label":`按难度和知识点筛选`,children:[/* @__PURE__ */ (0,F.jsx)(`h4`,{children:`难度`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-tag-choices`,children:s.map(({key:e,label:t})=>/* @__PURE__ */ (0,F.jsxs)(Yt,{active:i.levels.has(e),look:{className:Wt(e,n)},onToggle:()=>a({...i,levels:Jt(i.levels,e)}),children:[t,/* @__PURE__ */ (0,F.jsx)(`small`,{children:o.get(e)??0})]},e))}),/* @__PURE__ */ (0,F.jsx)(`h4`,{children:`知识点`}),r.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`题目都没有填写知识点`}):/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-tag-choices`,children:r.map(e=>/* @__PURE__ */ (0,F.jsxs)(Yt,{active:i.groups.has(e.key),look:Bt(e.group?.color),onToggle:()=>c(e),children:[e.key===``?`未归类`:e.key,/* @__PURE__ */ (0,F.jsx)(`small`,{children:e.count})]},e.key))}),r.filter(e=>i.groups.has(e.key)).map(e=>/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-tag-choices is-topics`,role:`group`,"aria-label":`${e.key===``?`未归类`:e.key}中的知识点`,children:e.topics.map(({name:e,group:t,count:n})=>/* @__PURE__ */ (0,F.jsxs)(Yt,{active:i.topics.has(e),look:Bt(t?.color),onToggle:()=>a({...i,topics:Jt(i.topics,e)}),children:[e,/* @__PURE__ */ (0,F.jsx)(`small`,{children:n})]},e))},e.key)),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-tag-foot`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:i.groups.size===0?`选一个大类，可以再选其中的知识点`:`满足任意一个知识点即可`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost small`,disabled:i.levels.size+i.groups.size===0,onClick:()=>a(L),children:`清除`})]})]})}function Zt(e,t,n){let r=new Set(e.map(e=>e.name));return[...t.flatMap(t=>e.filter(e=>e.group===t.name).map(e=>({name:e.name,group:t.name,color:t.color,words:[e.name,...e.aliases,t.name].map(T)}))),...n.filter(e=>!r.has(e)).map(e=>({name:e,group:`未归类`,color:void 0,words:[T(e)]}))]}function Qt(e,t){return e.words[0]===t?0:e.words[0].includes(t)?1:e.words.slice(1,-1).some(e=>e.includes(t))?2:3}function $t(e){let{preset:t,value:n,onChange:r,all:i=!1,unlisted:a}=e,o=(0,l.useId)(),s=(0,l.useRef)(null),[c,u]=(0,l.useState)(``),[d,f]=(0,l.useState)(!1),[p,m]=(0,l.useState)(0),h=(0,l.useMemo)(()=>Zt((t?.topics??[]).filter(e=>i||e.included),t?.groups??[],a??[]),[t,i,a]),g=(0,l.useMemo)(()=>{let e=new Map((t?.groups??[]).map(e=>[e.name,e.color]));return new Map((t?.topics??[]).map(t=>[t.name,e.get(t.group)]))},[t]),_=T(c),v=(0,l.useMemo)(()=>{let e=h.filter(e=>!n.includes(e.name));return _===``?e:e.filter(e=>e.words.some(e=>e.includes(_))).sort((e,t)=>Qt(e,_)-Qt(t,_))},[h,n,_]),y=Math.min(p,v.length-1),b=e=>{u(e),m(0),f(!0)},x=e=>{r([...n,e]),u(``),m(0),s.current?.focus()},S=e=>{if(f(!0),v.length===0)return;let t=(e+v.length)%v.length;m(t),document.getElementById(`${o}-${t}`)?.scrollIntoView({block:`nearest`})};return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field aho-topic-picker ${e.className??``}`,onBlur:e=>{e.currentTarget.contains(e.relatedTarget)||f(!1)},children:[/* @__PURE__ */ (0,F.jsx)(`label`,{htmlFor:o,children:e.label}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-input aho-topic-box`,onMouseDown:e=>{e.target===e.currentTarget&&(e.preventDefault(),s.current?.focus(),f(!0))},children:[n.map(e=>{let{className:t,style:i}=Bt(g.get(e));return/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`${t} is-chosen`,style:i,"aria-label":`去掉 ${e}`,title:`去掉 ${e}`,onClick:()=>{r(n.filter(t=>t!==e)),s.current?.focus()},children:[e,/* @__PURE__ */ (0,F.jsx)(`span`,{"aria-hidden":`true`,children:`×`})]},e)}),/* @__PURE__ */ (0,F.jsx)(`input`,{ref:s,id:o,role:`combobox`,"aria-expanded":d,"aria-controls":`${o}-list`,"aria-autocomplete":`list`,"aria-activedescendant":d&&v.length>0?`${o}-${y}`:void 0,autoComplete:`off`,value:c,placeholder:n.length===0?e.placeholder??`搜索名称、别名或大类`:``,onChange:e=>b(e.target.value),onFocus:()=>f(!0),onClick:()=>f(!0),onKeyDown:e=>{if(!e.nativeEvent.isComposing){if(e.key===`ArrowDown`)S(d?y+1:y);else if(e.key===`ArrowUp`)S(y-1);else if(e.key===`Enter`&&d&&v[y]!==void 0)x(v[y].name);else if(e.key===`Escape`&&d)f(!1);else if(e.key===`Backspace`&&c===``&&n.length>0){r(n.slice(0,-1));return}else return;e.preventDefault(),e.stopPropagation()}}})]}),d?/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-topic-list`,id:`${o}-list`,role:`listbox`,"aria-label":e.label,"aria-multiselectable":`true`,onMouseDown:e=>e.preventDefault(),children:v.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:t===null?`正在读取知识点…`:`没有找到。可以在「模板」页的「知识点与难度」中添加。`}):v.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`div`,{role:`presentation`,children:[_===``&&e.group!==v[t-1]?.group?/* @__PURE__ */ (0,F.jsx)(`h5`,{children:e.group}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{id:`${o}-${t}`,role:`option`,"aria-selected":!1,className:t===y?`is-active`:void 0,onClick:()=>x(e.name),children:[/* @__PURE__ */ (0,F.jsx)(`span`,{...Bt(e.color),children:e.name}),_===``?null:/* @__PURE__ */ (0,F.jsx)(`small`,{children:e.group})]})]},e.name))}):null]})}let en=1e3,tn=e=>e?.status===`running`||e?.status===`stopping`;function nn(e){let[t,n]=(0,l.useState)(null),r=(0,l.useRef)(e);r.current=e;let i=tn(t),a=t?.id;return(0,l.useEffect)(()=>{let e=!0;return fe().then(t=>{e&&t.ok&&tn(t.value)&&n(t.value)}),()=>{e=!1}},[]),(0,l.useEffect)(()=>{if(!i)return;let e=0,t,o=!0,s=async()=>{let i=await fe();if(!o)return;e=i.ok?0:e+1;let c=i.ok?i.value?.id!==a&&`服务已重启，结果未知`:e>=20&&`一直连接不上服务（${i.error}）`;c?n(e=>e&&{...e,status:`failed`,message:c}):i.ok&&n(i.value),c||i.ok&&!tn(i.value)?r.current():t=setTimeout(()=>void s(),en)};return t=setTimeout(()=>void s(),en/4),()=>{o=!1,clearTimeout(t)}},[i,a]),{job:t,follow:n,dismiss:(0,l.useCallback)(()=>n(null),[])}}let rn=e=>e.map(e=>e.path);function an({selected:e,disabled:t,run:n}){let[r,i]=(0,l.useState)([`validate`,`verify`,`stress`,`check`]),[a,o]=(0,l.useState)(!0);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:[`validate`,`verify`,`stress`,`check`].map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:r.includes(e),onChange:t=>i(t.target.checked?[...r,e]:r.filter(t=>t!==e))}),m[e]]},e))}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:a,onChange:e=>o(e.target.checked)}),`跳过已经通过、之后没有改动的`]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:t||r.length===0,onClick:()=>void n(`batch`,`批量检查`,{kind:`batch-check`,dirs:rn(e),steps:r,rerun:!a}),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`开始检查 `,e.length,` 道`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`验题逐题进行，保证用时可靠。可以中途停止，做完的结果会保留。`})]})]})}function on({difficulty:e,tags:t}){return`难度 ${e??`未填`}，${t.length===0?`没有知识点`:t.join(`、`)}`}function sn({state:e,selected:t,disabled:n,run:r}){let[i,a]=(0,l.useState)(``),[o,s]=(0,l.useState)([]),[c,u]=(0,l.useState)([]),d=Ht(e),[f,p]=(0,l.useState)(null),m=Number(i),h=i.trim()===``||m>0&&m<=10,g={kind:`problems-edit`,dirs:rn(t),add:o,remove:c,...i.trim()===``?{}:{difficulty:m}},_=JSON.stringify(g),v=f?.of===_?f.edits:null,y=v?.filter(n=>Me(t.find(e=>e.name===n.name),e.oj.profiles).length>0).length??0,b=[...new Set(t.flatMap(e=>e.badges.tags))],x=d===null?null:{...d,topics:d.topics.filter(e=>b.includes(e.name))};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`难度`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:i,placeholder:`不改`,onChange:e=>a(e.target.value)})]}),/* @__PURE__ */ (0,F.jsx)($t,{className:`is-tags`,label:`添加知识点`,preset:d,value:o,onChange:s,placeholder:`不添加`}),/* @__PURE__ */ (0,F.jsx)($t,{className:`is-tags`,label:`去掉知识点`,preset:x,value:c,onChange:u,placeholder:`不去掉`,all:!0,unlisted:b})]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:v===null?`aho-btn primary`:`aho-btn`,disabled:n||!h||i.trim()===``&&o.length===0&&c.length===0,onClick:()=>void r(`problems-edit`,`预览改动`,g,e=>p({of:_,edits:e.edits??[]})),children:`预览改动`})}),h?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-form-error`,children:[`难度应大于 0，不超过 `,10]}),v===null?null:v.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`所选题目已经是这样，没有需要改的。`}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows aho-batch-list`,children:v.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{title:e.name,children:Et(e.name).title}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[on(e.before),` → `,on(e.after)]})]},e.name))}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n,onClick:()=>void r(`problems-edit`,`改难度与知识点`,{...g,dryRun:!1}).then(e=>{p(null),e&&(a(``),s([]),u([]))}),children:[`确认改 `,v.length,` 道`]}),y===0?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[`其中 `,y,` 道已发布，改后会提示更新 OJ。`]})]})]})]})}function cn({state:e,selected:t,disabled:n,run:r}){let[i,a]=(0,l.useState)(``),[o,s]=(0,l.useState)(``),c=e.contests.find(e=>e.id===i),u=t.map(e=>e.name).filter(e=>c?.problems.includes(e)!==!0);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`比赛`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:c?.id??``,onChange:e=>a(e.target.value),children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:`新建比赛`}),e.contests.map(e=>/* @__PURE__ */ (0,F.jsxs)(`option`,{value:e.id,children:[e.title,`（`,e.problems.length,` 道题）`]},e.id))]})]}),c===void 0?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`比赛标题`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:o,onChange:e=>s(e.target.value)})]}):null,/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n||u.length===0||c===void 0&&o.trim()===``,onClick:()=>{let t=c??{id:S(e.contests),title:o.trim(),problems:[]};r(`contest-save`,`加入比赛 ${t.title}`,{kind:`contest-save`,contest:{id:t.id,title:t.title,problems:[...t.problems,...u]}}).then(e=>{e&&(s(``),a(t.id))})},children:[`加入 `,u.length,` 道`]})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`按列表中的顺序加在最后，可以到「比赛」中调整。`,u.length<t.length?`有 ${t.length-u.length} 道已在这场比赛中。`:``]})]})}function ln({selected:e,disabled:t,run:n}){let[r,i]=(0,l.useState)(`hydro`);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`目标 OJ`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:r,onChange:e=>i(e.target.value),children:Object.entries(d).map(([e,t])=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:t},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:t,onClick:()=>void n(`batch`,`批量导出`,{kind:`batch-build`,dirs:rn(e),target:r}),children:[`导出 `,e.length,` 个题目包`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:t,onClick:()=>void n(`blind-export`,`导出 ${e.length} 道题的盲审题面`,{kind:`blind-export`,dirs:rn(e)}),children:`导出盲审题面`})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`题目包生成在各题目录旁边，同名的旧包会被替换。盲审题面不含题名、标程与标签，交给审题者。`})]})}function un({state:e,selected:t,disabled:n,run:r,onConnect:i}){let a=e.oj.profiles.filter(e=>e.kind!==`syncoj`),[o,s]=(0,l.useState)(e.oj.activeProfileId),c=a.find(e=>e.id===o)??a[0],u=e.oj.profiles.length>a.length?`${p.syncoj} 按场次导入，请先加入比赛，再到「比赛」中发布整场。`:``;if(c===void 0)return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:u||`还没有可用的 OJ 连接。`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:i,children:`新增连接`})]});let d=e.credentials[c.id]?.configured===!0;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsx)(jt,{profiles:a,value:c.id,disabled:n,onChange:s}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n||!d,onClick:()=>void r(`batch`,`批量核对`,{kind:`batch-publish-plan`,dirs:rn(t),profileId:c.id}),children:[`核对 `,t.length,` 道`]})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`逐题核对，列出会新建和会覆盖的题目，不改动线上。确认之后才会发布。`,u]}),d?null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:c,disabled:n,run:r})]})}function dn({git:e,selected:t,disabled:n,run:r}){let[i,a]=(0,l.useState)(``),o=t.filter(t=>(e?.problems.find(e=>e.name===t.name)?.changed??0)>0);return e?.status===`ready`?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`版本说明`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:i,maxLength:200,placeholder:`更新 ${o.length} 道题`,onChange:e=>a(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n||o.length===0||e.blocked!==void 0,onClick:()=>void r(`git-save`,`保存 ${o.length} 道题`,{kind:`git-save`,dirs:rn(o),message:i.trim()||`更新 ${o.length} 道题`}).then(e=>{e&&a(``)}),children:[`保存 `,o.length,` 道有改动的`]})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:e.blocked===void 0?`aho-hint`:`aho-hint aho-warn`,children:e.blocked??`保存为一个版本，没有选中的题目不受影响。`})]}):/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`还没有启用版本，请先到「版本」中设置。`})}function fn({selected:e,disabled:t,run:n}){let r=rn(e).join(`
`),[i,a]=(0,l.useState)(``);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`用各题的生成器重新生成输入，再用标程生成答案。有变化的旧文件备份到 data-backup/，没有生成器的题目会跳过。`}),i===r?/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`会改写这些题的 data/：`,e.map(e=>e.name).join(`、`)]}):null,/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:i===r?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn danger is-confirm`,disabled:t,onClick:()=>{a(``),n(`batch`,`批量重造数据`,{kind:`batch-check`,dirs:rn(e),steps:[`data`],rerun:!0})},children:[`确认重造 `,e.length,` 道`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>a(``),children:`取消`})]}):/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:t,onClick:()=>a(r),children:[`重造 `,e.length,` 道题的数据`]})})]})}let pn=[{key:`check`,label:`检查`,Form:an},{key:`edit`,label:`改难度与知识点`,Form:sn},{key:`contest`,label:`加入比赛`,Form:cn},{key:`export`,label:`导出`,Form:ln},{key:`publish`,label:`发布到 OJ`,Form:un},{key:`version`,label:`保存版本`,Form:dn,rare:!0},{key:`data`,label:`重造数据`,Form:fn,rare:!0}];function mn({state:e,run:t}){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`批量操作显示在`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-views`,role:`group`,"aria-label":`批量操作显示在`,children:[[[`bar`,`底部`],[`page`,`右侧`]].map(([n,r])=>/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:e.batchView===n?`is-active`:void 0,"aria-pressed":e.batchView===n,onClick:()=>{e.batchView!==n&&t(`batch-view`,`保存显示位置`,{kind:`batch-view`,view:n})},children:r},n)),/* @__PURE__ */ (0,F.jsx)(ht,{})]})]})}function hn(e){let{popover:t,onClose:n}=e;return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock`,role:`region`,"aria-label":e.label,onKeyDown:e=>{e.key===`Escape`&&n()},children:[t===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-window`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn icon ghost`,"aria-label":`收起`,onClick:n,children:/* @__PURE__ */ (0,F.jsx)(Qe,{size:12})}),t]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-dock-bar`,children:e.children})]})}function gn(e){let[t,n]=(0,l.useState)(null),r=pn.find(e=>e.key===t),i=e=>n(t===e?null:e);return/* @__PURE__ */ (0,F.jsxs)(hn,{label:`批量操作`,onClose:()=>n(null),...r===void 0?t===`more`?{popover:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`更多`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:pn.map(e=>/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:e.rare?`aho-btn`:`aho-btn is-folded`,onClick:()=>n(e.key),children:e.label},e.key))}),/* @__PURE__ */ (0,F.jsx)(mn,{state:e.state,run:e.run})]})}:{}:{popover:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:r.label}),/* @__PURE__ */ (0,F.jsx)(r.Form,{...e})]})},children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{"aria-live":`polite`,children:[`已选 `,e.selected.length,` 道题`]}),pn.filter(e=>!e.rare).map(e=>/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn${e.key===`check`?` primary`:` is-foldable`}${t===e.key?` is-open`:``}`,"aria-expanded":t===e.key,onClick:()=>i(e.key),children:e.label},e.key)),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:t===`more`||r?.rare?`aho-btn is-open`:`aho-btn`,"aria-expanded":t===`more`,onClick:()=>i(`more`),children:`更多`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:e.onClear,children:`清除`})]})}function _n(e){let{selected:t}=e,n=/* @__PURE__ */ new Map;for(let r of t){let t=Pe(r,e.state.oj.profiles).split(`，`)[0];n.set(t,(n.get(t)??0)+1)}let[r,i]=(0,l.useState)(!1);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:`已选 ${t.length} 道题`,note:[...n].sort((e,t)=>t[1]-e[1]).slice(0,5).map(([e,t])=>`${t} 道${e}`).join(`，`),children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,"aria-expanded":r,onClick:()=>i(!r),children:r?`收起题目`:`查看所选题目`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onClear,children:`清除选择`})]}),r?/* @__PURE__ */ (0,F.jsx)(`section`,{className:`aho-section`,children:/* @__PURE__ */ (0,F.jsx)(`p`,{children:t.map(e=>e.name).join(`、`)})}):null,pn.map(({key:t,label:n,Form:r})=>/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:n}),/* @__PURE__ */ (0,F.jsx)(r,{...e})]},t)),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`显示位置`}),/* @__PURE__ */ (0,F.jsx)(mn,{state:e.state,run:e.run})]})]})}let vn={ok:`ok`,warn:`warn`,failed:`warn`,waiting:`off`,running:`off`,skipped:`off`};function yn(e){if(e.status===`stopping`)return`正在停止${e.op===`check`?``:`，等当前这道做完`}`;if(e.status===`running`){let t=e.items.find(e=>e.status===`running`);return`${e.title}${t===void 0?``:`：${e.step===void 0?``:`正在${m[e.step]} `}${bn(e,t.name)}`}`}let t=t=>e.items.filter(e=>e.status===t).length,n=e.op===`publish-plan`,r=n?e.items.filter(e=>e.status===`skipped`&&e.plan===void 0).length:0,i=[[`ok`,`道完成`],[`failed`,`道没有通过`],[`warn`,`道要留意`],[`skipped`,`道没有做完`]].map(([i,a])=>[t(i)-(i===`skipped`?r:0),n?{ok:`道可以发布`,failed:`道有问题`,warn:``,skipped:`道不用更新`}[i]:e.op!==`check`&&i===`failed`?`道失败`:a]).filter(([e])=>e>0).map(([t,n])=>`${t} ${e.op===`contest-build`?n.replace(`道`,`场`):n}`);return r>0&&i.push(`${r} 道没有核对`),`${e.title}${e.status===`stopped`?`，已停止`:``}：${[e.message,i.join(`，`)].filter(e=>e!==``).join(`。`)}`}function bn(e,t){return e.op===`contest-build`?t:Et(t).title}function xn(e){return e.items.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:e.title}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:e.items.map(e.row)}),e.children]})}function Sn(e){let{job:t,state:n,disabled:r,run:i}=e,a=new Map(n.contests.map(e=>[e.id,e.title])),o=tn(t),s=n=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:vn[n.status]}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:n.name,children:a.get(n.name)??bn(t,n.name)}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:n.status===`failed`?`aho-hint aho-warn`:`aho-hint`,title:n.message,children:n.message||`等待中`}),t.op===`contest-build`||![`failed`,`warn`].includes(n.status)?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>e.onOpenProblem(n.name),children:`查看`})]},n.name),c=t.items.filter(e=>e.status===`failed`),l=t.items.filter(e=>e.status!==`failed`),u=t.items.filter(e=>e.status!==`ok`),d=u.map(e=>e.name);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[o?/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-batch-progress`,role:`progressbar`,"aria-label":t.title,"aria-valuemin":0,"aria-valuemax":t.total,"aria-valuenow":t.done,children:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-progress-bar`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{style:{width:`${t.done/t.total*100}%`}})})}):null,!o&&t.op===`publish-plan`?/* @__PURE__ */ (0,F.jsx)(Cn,{...e},t.id):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(xn,{title:t.op===`check`?`没有通过 ${c.length} 道`:`失败 ${c.length} ${t.op===`contest-build`?`场`:`道`}`,items:c,row:s}),/* @__PURE__ */ (0,F.jsx)(xn,{title:c.length===0?`全部`:`其余`,items:l,row:s}),o||u.length===0||t.op!==`check`&&t.op!==`publish`?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:t.op===`check`?/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:r,onClick:()=>void i(`batch`,`批量检查`,{kind:`batch-check`,dirs:d,steps:t.steps??[]}),children:[`只重跑没有通过的 `,u.length,` 道`]}):/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:r,onClick:()=>void i(`batch`,`批量核对`,{kind:`batch-publish-plan`,dirs:d,profileId:t.profileId??``}),children:[`重新核对没有发布的 `,u.length,` 道`]})})]})]})}function Cn({job:e,state:t,disabled:n,run:r}){let i=t.oj.profiles.find(t=>t.id===e.profileId),[a,o]=(0,l.useState)(/* @__PURE__ */ new Map),[s,c]=(0,l.useState)(!1),u=e=>t.problems.find(t=>t.name===e)?.verified===`ok`,d=t=>e.items.filter(e=>e.plan?.change===t),f=e=>s||u(e.name),p=d(`create`).filter(f),m=d(`update`).filter(f),h=[...d(`create`),...d(`update`)].filter(e=>!f(e)),g=e=>a.get(e.name)??e.plan?.change===`create`,_=[...p,...m].filter(g),v=[p,m].map(e=>e.filter(g).length),y=e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,"aria-label":e.name,checked:g(e),disabled:n,onChange:t=>o(new Map(a).set(e.name,t.target.checked))}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:e.name,children:Et(e.name).title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:e.plan?.change===`update`?`aho-hint aho-warn`:`aho-hint`,children:e.message}),e.plan?.changes===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-diff`,children:[/* @__PURE__ */ (0,F.jsx)(`summary`,{children:`查看差异`}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[[...e.plan.changes,...e.plan.warnings??[]].join(`；`),`。逐行差异在题目的「发布」中查看。`]})]})]},e.name),b=e=>t=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:t.plan?.change===`same`?`ok`:`warn`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:t.name,children:Et(t.name).title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:e??t.message})]},t.name),x=()=>{r(`batch`,`批量发布`,{kind:`batch-publish`,profileId:e.profileId??``,items:_.map(({name:e,plan:t})=>({dir:e,...t?.change===`update`?{pid:t.pid,...t.expect===void 0?{}:{expect:t.expect}}:{}}))})},S=i!==void 0&&t.credentials[i.id]?.configured===!0;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(xn,{title:`会新建 ${p.length} 道${i?.kind===`domjudge`?``:`，对选手隐藏`}`,items:p,row:y}),/* @__PURE__ */ (0,F.jsx)(xn,{title:`会覆盖线上 ${m.length} 道`,items:m,row:y,children:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`默认不勾选。覆盖前会备份线上内容，编号、可见性与提交记录不变。`})}),/* @__PURE__ */ (0,F.jsx)(xn,{title:`没有通过验题 ${h.length} 道`,items:h,row:b(`还没有验题，或结果没有通过、已过期`)}),h.length===0&&!s?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:s,disabled:n,onChange:e=>c(e.target.checked)}),`没有通过验题的也列入发布`]}),/* @__PURE__ */ (0,F.jsx)(xn,{title:`不能发布`,items:e.items.filter(e=>e.status===`failed`),row:b()}),/* @__PURE__ */ (0,F.jsx)(xn,{title:`没有核对`,items:e.items.filter(e=>e.status===`skipped`&&e.plan===void 0),row:b(`核对提前结束，请重新核对`)}),/* @__PURE__ */ (0,F.jsx)(xn,{title:`与线上一致，不用更新`,items:d(`same`),row:b()}),p.length+m.length===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-actions`,children:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:v[1]>0?`aho-btn danger is-confirm`:`aho-btn primary`,disabled:n||!S||_.length===0,onClick:x,children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),_.length===0?`请勾选题目`:`确认${[v[0]>0?`新建 ${v[0]} 道`:``,v[1]>0?`覆盖 ${v[1]} 道`:``].filter(e=>e!==``).join(`、`)}`]})})]})}function wn({job:e,run:t,onDismiss:n}){return tn(e)?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:e.status===`stopping`,onClick:()=>void t(`batch-stop`,`停止`,{kind:`batch-stop`}),children:`停止`}):/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:n,children:`关闭`})}function Tn(e){let{job:t}=e,n=!tn(t)&&(t.op===`publish-plan`||t.status===`failed`||t.items.some(e=>e.status===`failed`)),[r,i]=(0,l.useState)(null),a=`${t.id} ${tn(t)}`,o=r?.of===a?r.open:n;return/* @__PURE__ */ (0,F.jsxs)(hn,{label:`批量操作的进度`,onClose:()=>i({of:a,open:!1}),...o?{popover:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:t.title}),/* @__PURE__ */ (0,F.jsx)(Sn,{...e})]})}:{},children:[tn(t)?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-spinner`}):/* @__PURE__ */ (0,F.jsx)(yt,{tone:t.status===`failed`||n&&t.op!==`publish-plan`?`warn`:`ok`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{"aria-live":`polite`,title:yn(t),children:yn(t)}),tn(t)?/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-progress`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-progress-bar`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{style:{width:`${t.done/t.total*100}%`}})}),t.done,`/`,t.total]}):null,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,"aria-expanded":o,onClick:()=>i({of:a,open:!o}),children:o?`收起`:`查看`}),/* @__PURE__ */ (0,F.jsx)(wn,{...e})]})}function En(e){return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(gt,{title:e.job.title,note:yn(e.job),children:/* @__PURE__ */ (0,F.jsx)(wn,{...e})}),/* @__PURE__ */ (0,F.jsx)(Sn,{...e})]})}let Dn=[`0`,`1`,`10`,`20`,`30`,`40`,`50`,`60`,`70`,`80`,`90`,`满`];function On(e){return e===0?`0 分`:e===Dn.length-1?`满分`:e===1?`不到满分的 10%`:`满分的 ${e-1}0% 至 ${e}0%`}let kn=e=>`${Math.round(e*100)}%`;function An(e){return new Promise((t,n)=>{let r=new FileReader;r.onload=()=>t(String(r.result).replace(/^[^,]*,/,``)),r.onerror=()=>n(r.error??/* @__PURE__ */ Error(`读取失败`)),r.readAsDataURL(e)})}function jn(e){let{contest:t}=e,n=e.state.oj.profiles.filter(e=>e.kind===`hydro`||e.kind===`hoj`),[r,i]=(0,l.useState)(``),[a,o]=(0,l.useState)(``),[s,c]=(0,l.useState)(null),[u,d]=(0,l.useState)(null),[f,p]=(0,l.useState)(null),[m,h]=(0,l.useState)(!1),[g,_]=(0,l.useState)(e.state.scored.length>0),[v,y]=(0,l.useState)(`table`),[b,x]=(0,l.useState)(``),S=m||f?.status===`running`;(0,l.useEffect)(()=>{let e=!1,n,r=async()=>{let i=await me(t.id);e||(i.ok&&p(i.value),S&&(n=setTimeout(()=>void r(),1e3)))};return r(),()=>{e=!0,clearTimeout(n)}},[t.id,S]);let C=n.find(e=>e.id===r),w=C===void 0||e.state.credentials[C.id]?.configured===!0,T=C===void 0?s!==null:a.trim()!==``,E=async()=>{d(null);let n;if(C!==void 0)n={kind:`contest-analyze`,id:t.id,profileId:C.id,contest:a.trim(),...g?{keep:{}}:{}};else{if(s===null)return;if(s.size>29e5)return d(`成绩表超过 2.9 MB，请只保留成绩后另存，或改用脚本分析`);try{n={kind:`contest-analyze`,id:t.id,table:{name:s.name,data:await An(s)},...g?{keep:{source:v,account:b.trim()}}:{}}}catch{return d(`无法读取这个文件，请重新选择`)}}h(!0),await e.run(`contest-analyze:${t.id}`,`赛后分析 ${t.title}`,n),h(!1)},D=e.disabled||S,ee=f?.last;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`赛后分析`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`成绩来源`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:r,disabled:D,onChange:e=>i(e.target.value),children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:`成绩表格`}),n.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name||e.id},e.id))]})]}),C===void 0?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-wide`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`CSV 或 xlsx 文件`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input aho-file`,type:`file`,accept:`.csv,.tsv,.txt,.xlsx`,disabled:D,onChange:e=>c(e.target.files?.[0]??null)})]}):/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-wide`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`比赛网址或 id`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:a,disabled:D,placeholder:`${C.base}/contest/…`,onChange:e=>o(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:D||!T||!w,onClick:()=>void E(),children:[/* @__PURE__ */ (0,F.jsx)(qe,{size:13}),S?`正在分析`:`开始分析`]})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:g,disabled:D,onChange:e=>_(e.target.checked)}),`同时保存每个人的成绩，用于多场分析`]}),g?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[C===void 0?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`用户名来自`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:v,disabled:D,onChange:e=>y(e.target.value),children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:`table`,children:`不属于任何 OJ 连接`}),e.state.oj.profiles.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name||e.id},e.id))]})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`用户名所在的列`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:b,disabled:D,placeholder:`自动识别`,onChange:e=>x(e.target.value)})]})]}):null,/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`用户名与得分只保存在这台电脑的数据目录，不进入题目目录、git 与题目包，可以随时在「多场分析」中删除。`})]}):null,u===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:u}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,"aria-live":`polite`,children:S?f?.status===`running`?f.message:`准备分析`:w?C===void 0?`每行一名选手，每题一列得分。Hydro、HOJ、SyncOJ 导出的 OI 成绩表可以直接使用。`:`读取每题得分与逐点结果，不修改 OJ 上的内容。每人每题一次请求，人多时需要几分钟。`:`此连接还没有登录，请先在「OJ」页登录。`}),S||ee===void 0?null:/* @__PURE__ */ (0,F.jsx)(Fn,{report:ee.report,source:ee.source,at:ee.at})]})}function Mn(e){let t=Math.ceil(e.columns.length/12);return/* @__PURE__ */ (0,F.jsxs)(`figure`,{className:`aho-histogram`,children:[/* @__PURE__ */ (0,F.jsx)(`figcaption`,{children:e.title}),/* @__PURE__ */ (0,F.jsx)(`ol`,{children:e.columns.map((e,n)=>/* @__PURE__ */ (0,F.jsxs)(`li`,{"data-tip":e.tip,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-column-plot`,"aria-hidden":`true`,children:[e.value===void 0?null:/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.value}),/* @__PURE__ */ (0,F.jsx)(`i`,{style:{height:`calc((100% - 18px) * ${e.share})`}})]}),/* @__PURE__ */ (0,F.jsx)(`span`,{"aria-hidden":`true`,children:n%t===0?e.label:`\xA0`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-sr`,children:e.tip})]},n))})]})}function Nn(e){let{histogram:t}=e.stats,n=Math.max(1,...t);return/* @__PURE__ */ (0,F.jsx)(Mn,{title:`得分分布（人数，横轴为得分占满分的百分比）`,columns:t.map((e,t)=>({label:Dn[t]??``,share:e/n,tip:`${On(t)}：${e} 人`,...e===0?{}:{value:String(e)}}))})}function Pn(e){return e.count===0?`没有成绩`:`平均 ${e.mean} / ${e.full}，中位数 ${e.median}，标准差 ${e.stdev}，最高 ${e.max}`}function Fn(e){let{report:t}=e;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`${e.source}，${new Date(e.at).toLocaleString(`zh-CN`,{hour12:!1})} 分析。${t.contestants} 人参赛`,t.absent===0?`。`:`，另有 ${t.absent} 人没有提交，不计入。`]}),t.warnings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),/* @__PURE__ */ (0,F.jsxs)(`ul`,{className:`aho-verify aho-analysis`,children:[t.problems.length<2?null:/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-verify-head`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`总分`}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:Pn(t.total)})]}),/* @__PURE__ */ (0,F.jsx)(Nn,{stats:t.total})]}),t.problems.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-verify-head`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.title===``||e.label.includes(e.title)?e.label:`${e.label} ${e.title}`}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:Pn(e)}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`提交 `,e.submitted,` 人`]}),e.discrimination===null?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{title:`这道题的得分与其他题总分的相关系数，越接近 1，越能区分水平不同的选手`,children:[`区分度 `,e.discrimination.toFixed(2)]})]}),e.findings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-charts`,children:[/* @__PURE__ */ (0,F.jsx)(Nn,{stats:e}),e.cases.length===0?null:/* @__PURE__ */ (0,F.jsx)(Mn,{title:`各测试点通过率`,columns:e.cases.map(({name:e,passed:t,ran:n,rate:r})=>({label:e,share:r??0,tip:r===null?`测试点 ${e}：没有运行`:`测试点 ${e}：${t} / ${n} 人通过，${kn(r)}`}))})]}),e.groups.length===0?null:/* @__PURE__ */ (0,F.jsx)(`dl`,{className:`aho-bars`,children:e.groups.map(e=>/* @__PURE__ */ (0,F.jsxs)(`div`,{title:`测试点 ${e.cases.join(`、`)}`,children:[/* @__PURE__ */ (0,F.jsxs)(`dt`,{children:[e.label,e.score===null?``:`（${e.score} 分）`]}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-bar`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{style:{width:`${(e.rate??0)*100}%`}})}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-bar-value`,children:[e.passed,` / `,e.ran,` 人`]})]})]},e.label))})]},e.label))]})]})}function In(e,t){return e.filter(e=>Me(e,[t]).length===0)}function Ln(e){let{profile:t,run:n}=e,r=In(e.problems,t),[i,a]=(0,l.useState)(``),[o,s]=(0,l.useState)(null),c=r.map(e=>e.name).join(`
`),u=r.filter(e=>Ne(e,[t])!==`publish`);if(r.length===0)return null;let d=async e=>{for(let[i,a]of r.entries())if(s(`${e?`预演`:`发布`}第 ${i+1} 道，共 ${r.length} 道：${a.name}`),!await n(`publish:${a.path}`,`${e?`预演发布`:`发布`} ${a.name}`,{kind:`publish`,dir:a.path,profileId:t.id,pid:``,hidden:!0,dryRun:e}))return!1;return!0},f=async e=>{a(``);let t=await d(e);s(null),e&&t&&a(c)},p=i===c,m=e.disabled||o!==null;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,"aria-live":`polite`,children:o??`有 ${r.length} 道题没有从这里发布到 ${t.name}，${t.kind===`domjudge`?`加入比赛前参赛队看不到`:`会对选手隐藏`}，${t.kind===`uoj`?`编号由 UOJ 分配`:`编号取自各题 spec.json`}。已经在线上的题目，请先在题目页核对一次。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:m,onClick:()=>void f(!0),children:[`预演 `,r.length,` 道`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:p?`aho-btn primary`:`aho-btn`,disabled:m||!p||!e.configured,onClick:()=>void f(!1),children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认发布 `,r.length,` 道`]})]}),u.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`其中 `,u.map(e=>e.name).join(`、`),` 还没有做完或没有通过验题。`]})]})}let Rn=.4;function zn(e,t){if(e.length===0)return null;let n=t.map(({difficulty:e})=>e).filter(e=>e!==void 0);return{rate:e.reduce((e,t)=>e+t,0)/e.length,...n.length===0?{}:{difficulty:[Math.min(...n),Math.max(...n)]}}}function Bn(e,t,n,r){let i=t.map(e=>{let t=r===void 0?e.rows:e.rows.filter(e=>e.person===r),i=e.problems.map((e,r)=>({problem:e,rates:n(e)?t.map(({rates:e})=>e[r]??null).filter(e=>e!==null):[]})).filter(({rates:e})=>e.length>0);return{rates:i.flatMap(({rates:e})=>e),problems:i.map(({problem:e})=>e)}}),a=i.flatMap(e=>e.problems),o=zn(i.flatMap(e=>e.rates),a);return o===null?null:{name:e,problems:a.length,cells:i.map(e=>zn(e.rates,e.problems)),total:o}}let Vn=(e,t)=>Object.hasOwn(e.groups,t)?e.groups[t]:`未归类`,Hn=(e,t)=>n=>n.topics.some(n=>Vn(e,n)===t);function Un(e,t,n){let r=[...new Set(t.flatMap(e=>e.problems.flatMap(e=>e.topics)))];return[...new Set(r.map(t=>Vn(e,t)))].flatMap(i=>{let a=Bn(i,t,Hn(e,i),n);if(a===null)return[];let o=r.filter(t=>Vn(e,t)===i).map(e=>Bn(e,t,t=>t.topics.includes(e),n)).filter(e=>e!==null);return[{...a,topics:o.sort((e,t)=>e.total.rate-t.total.rate)}]}).sort((e,t)=>e.total.rate-t.total.rate)}function Wn(e,t,n){return e.levels.flatMap(({name:e,min:r,max:i})=>{let a=Bn(e,t,({difficulty:e})=>e!==void 0&&e>=r&&e<=i,n);return a===null?[]:[{...a,range:`${r}–${i}`}]})}function Gn(e,t,n){let r=Hn(e,n),i=Bn(n,t,r);if(i===null)return[];let a=i.cells.flatMap((e,t)=>e===null?[]:[t]);return e.people.flatMap(e=>{let n=Bn(e.name,t,r,e.id);if(n===null)return[];let o=e=>{let t=e.map(e=>n.cells[e]==null?null:n.cells[e].rate-i.cells[e].rate);return t.includes(null)?null:t.reduce((e,t)=>e+t,0)/t.length},[s,c]=a.length<4?[null,null]:[o(a.slice(0,2)),o(a.slice(-2))];return[{...n,person:e,change:s===null||c===null?null:Math.round((c-s)*100)}]}).sort((e,t)=>e.total.rate-t.total.rate)}let Kn=e=>e.total.rate<.4&&e.problems>=2,qn=e=>e.problems<3;function Jn(e){let t=e.total.difficulty;return{count:qn(e)?1:2,...t===void 0?{}:{min:Math.max(0,t[0]-1),max:t[1]},tags:e.topics.map(e=>e.name)}}function Yn(e){let t=/^[=+\-@]/.test(e)?`\t${e}`:e;return/[",\r\n\t]/.test(t)?`"${t.replaceAll(`"`,`""`)}"`:t}function Xn(e){let t=e.people.map(t=>[t.name,...e.sources.map(({id:e})=>t.accounts.filter(({source:t})=>t===e).map(({account:e})=>e).join(`|`))]),n=[[`姓名`,...e.sources.map(({label:e})=>e)],...t].map(e=>e.map(Yn).join(`,`)).join(`\r
`),r=URL.createObjectURL(new Blob([`﻿`,n,`\r
`],{type:`text/csv`})),i=document.createElement(`a`);i.href=r,i.download=`用户名对照表.csv`,i.click(),setTimeout(()=>URL.revokeObjectURL(r),1e3)}function Zn(e){let{book:t,disabled:n}=e,[r,i]=(0,l.useState)(null),a=(0,l.useRef)(null);(0,l.useEffect)(()=>{if(r===null)return;let e=setTimeout(()=>i(null),5e3);return()=>clearTimeout(e)},[r]);let o=(t,n)=>e.run(n.kind,t,n,({scores:t})=>{t!==void 0&&e.onBook(t)}),s=(e,t,n)=>{if(r!==e)return i(e);i(null),o(t,n)},c=new Map(t.people.map(e=>[e.id,e])),u=new Map(t.sources.map(({id:e,label:t})=>[e,t])),d=e.state.contests.filter(({id:e})=>!t.contests.some(t=>t.id===e)),f=e=>e.accounts.map(({source:e,account:t})=>`${t}（${u.get(e)??e}）`).join(`、`);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:`成绩与对照表`,note:`只保存在这台电脑的数据目录，不进入题目目录、git 与题目包`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:e.hidden,onChange:t=>e.onHide(t.target.checked)}),`隐藏姓名`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onClose,children:`返回分析`})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`各场成绩`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-heat-wrap`,children:/* @__PURE__ */ (0,F.jsxs)(`table`,{className:`aho-people`,children:[/* @__PURE__ */ (0,F.jsx)(`thead`,{children:/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`比赛`}),/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`来源`}),/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`日期`}),/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`人数`}),/* @__PURE__ */ (0,F.jsx)(`th`,{})]})}),/* @__PURE__ */ (0,F.jsxs)(`tbody`,{children:[t.contests.map(t=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`td`,{children:/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.title})}),/* @__PURE__ */ (0,F.jsx)(`td`,{children:u.get(t.source)??t.source}),/* @__PURE__ */ (0,F.jsx)(`td`,{children:/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`date`,"aria-label":`${t.title} 的日期`,defaultValue:t.date,disabled:n,onBlur:({target:e})=>{e.value!==``&&e.value!==t.date&&o(`保存比赛日期`,{kind:`scores-date`,id:t.id,date:e.value})}},t.date)}),/* @__PURE__ */ (0,F.jsx)(`td`,{children:t.rows.length}),/* @__PURE__ */ (0,F.jsxs)(`td`,{children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small ghost`,onClick:()=>e.onOpenContest(t.id),children:`重新读取`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:r===t.id?`aho-btn small danger is-confirm`:`aho-btn small danger`,disabled:n,onClick:()=>s(t.id,`删除比赛成绩`,{kind:`scores-delete`,id:t.id}),children:r===t.id?`确认删除？`:`删除成绩`})]})]},t.id)),d.map(t=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`td`,{children:/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.title})}),/* @__PURE__ */ (0,F.jsx)(`td`,{colSpan:3,className:`aho-hint`,children:`没有保存每个人的成绩`}),/* @__PURE__ */ (0,F.jsx)(`td`,{children:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>e.onOpenContest(t.id),children:`读取成绩`})})]},t.id))]})]})}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`各场按日期排列。读取成绩在比赛方案的「赛后分析」中进行。`})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-section-head`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`同一个学生的用户名`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{ref:a,type:`file`,accept:`.csv`,hidden:!0,onChange:({target:e})=>{let t=e.files?.[0];e.value=``,t!==void 0&&t.text().then(e=>o(`导入对照表`,{kind:`people-import`,text:e}))}}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,disabled:n,onClick:()=>a.current?.click(),children:`导入 CSV`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,disabled:t.people.length===0,onClick:()=>Xn(t),children:`导出 CSV`})]})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`CSV 的第一列是「姓名」，可以写代号；其余各列的列名是 OJ 连接的名称，内容是用户名，一格有几个时用 | 分开。`}),e.hidden?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-text`,children:`已隐藏姓名与用户名，取消勾选「隐藏姓名」后可以修改。`}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[t.suggestions.length===0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-warn`,children:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`下面 `,t.suggestions.length,` 组可能是同一个学生，确认前按不同的人计算。`]})}),/* @__PURE__ */ (0,F.jsx)(`ol`,{className:`aho-rows`,children:t.suggestions.map(({ids:e,reason:t})=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[e.map(e=>{let t=c.get(e);return`${t.name}：${f(t)}`}).join(`，`),`。`,t]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,disabled:n,onClick:()=>void o(`保存对照表`,{kind:`people-merge`,ids:e}),children:`是同一人`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,disabled:n,onClick:()=>void o(`保存对照表`,{kind:`people-distinct`,ids:e}),children:`不是`})]},e.join(`
`)))})]}),t.people.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`保存成绩后，参赛的用户名会列在这里。`}):/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-heat-wrap`,children:/* @__PURE__ */ (0,F.jsxs)(`table`,{className:`aho-people`,children:[/* @__PURE__ */ (0,F.jsx)(`thead`,{children:/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`姓名或代号`}),t.sources.map(({id:e,label:t})=>/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:t},e)),/* @__PURE__ */ (0,F.jsx)(`th`,{})]})}),/* @__PURE__ */ (0,F.jsx)(`tbody`,{children:t.people.map(e=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`td`,{children:/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,"aria-label":`姓名或代号`,defaultValue:e.name,disabled:n,onKeyDown:e=>{e.key===`Enter`&&!e.nativeEvent.isComposing&&e.currentTarget.blur()},onBlur:({target:t})=>{let n=t.value.trim();n===``?t.value=e.name:n!==e.name&&o(`保存对照表`,{kind:`people-rename`,id:e.id,name:n})}},e.name)}),t.sources.map(({id:t})=>/* @__PURE__ */ (0,F.jsx)(`td`,{children:e.accounts.filter(({source:e})=>e===t).map(({account:e})=>e).join(`、`)||/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`没有`})},t)),/* @__PURE__ */ (0,F.jsx)(`td`,{children:e.accounts.length>1?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small ghost`,disabled:n,onClick:()=>void o(`保存对照表`,{kind:`people-split`,id:e.id}),children:`拆开`}):/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,"aria-label":`${e.name} 与谁是同一人`,value:``,disabled:n,onChange:({target:t})=>{t.value!==``&&o(`保存对照表`,{kind:`people-merge`,ids:[t.value,e.id]})},children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:`与…是同一人`}),t.people.filter(({id:t})=>t!==e.id).map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name},e.id))]})})]},e.id))})]})})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`删除`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:r===``?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:n,onClick:()=>s(``,`删除全部成绩与对照表`,{kind:`scores-delete`}),children:r===``?`确认全部删除？`:`删除全部成绩与对照表`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`比赛方案、题目与单场的赛后分析不受影响。删除后不能恢复。`})]})]})]})}let Qn=e=>`${Math.round(e*100)}%`,$n=!1;function er(e){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-views`,role:`group`,"aria-label":`比赛页的内容`,children:[[[`plans`,`比赛方案`],[`multi`,`多场分析`]].map(([t,n])=>/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:t===e.view?`is-active`:void 0,"aria-pressed":t===e.view,onClick:()=>e.onChange(t),children:n},t)),/* @__PURE__ */ (0,F.jsx)(ht,{})]})}function tr([e,t]){return e===t?String(e):`${e}–${t}`}function nr(e){let{cell:t}=e;return t===null?/* @__PURE__ */ (0,F.jsx)(`td`,{children:`–`}):/* @__PURE__ */ (0,F.jsxs)(`td`,{className:e.weak===!0?`is-weak`:void 0,style:{"--aho-rate":t.rate},children:[Qn(t.rate),e.detail!==!0||t.difficulty===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`small`,{children:[`难度 `,tr(t.difficulty)]}),e.weak===!0?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-sr`,children:`，薄弱`}):null]})}function rr(e){return/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-heat-wrap`,children:/* @__PURE__ */ (0,F.jsxs)(`table`,{className:`aho-heat`,"aria-label":e.label,children:[/* @__PURE__ */ (0,F.jsx)(`thead`,{children:/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`td`,{}),e.contests.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`th`,{scope:`col`,title:e.title,children:[`第 `,t+1,` 场`,/* @__PURE__ */ (0,F.jsx)(`small`,{children:ir(e.date)})]},e.id)),/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:`合计`}),e.last===void 0?null:/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`col`,children:e.last})]})}),/* @__PURE__ */ (0,F.jsx)(`tbody`,{children:e.children})]})})}function ir(e){let[,t,n]=e.split(`-`);return`${Number(t)}/${Number(n)}`}function ar(){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-scale`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`得分率`}),[.1,.4,.7,1].map(e=>/* @__PURE__ */ (0,F.jsx)(`i`,{style:{"--aho-rate":e}},e)),/* @__PURE__ */ (0,F.jsx)(`span`,{children:`低到高`}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-weak-key`,children:[`合计低于 `,Qn(Rn)]})]})}function or(e){let{state:t}=e,[n,r]=(0,l.useState)(null),[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(/* @__PURE__ */ new Set),[c,u]=(0,l.useState)(!1),[d,f]=(0,l.useState)($n);(0,l.useEffect)(()=>{let e=!1;return he().then(t=>{e||(t.ok&&r(t.value),a(t.ok?null:t.error))}),()=>{e=!0}},[t]);let p=(0,l.useMemo)(()=>n?.contests.filter(({id:e})=>!o.has(e))??[],[n,o]),m=t.contests.filter(({id:e})=>!t.scored.includes(e)),h=e=>s(t=>{let n=new Set(t);return n.delete(e)||n.add(e),n}),g=e=>{$n=e,f(e)},_=/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-include`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`计入分析的比赛`}),n?.contests.map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:!o.has(e.id),onChange:()=>h(e.id)}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.title}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[e.date,`，`,e.rows.length,` 人，`,e.problems.length,` 道题`]})]})]},e.id)),m.map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:!1,disabled:!0}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`没有保存每个人的成绩`})]})]},e.id))]});return/* @__PURE__ */ (0,F.jsx)(mt,{label:`多场分析`,items:[],selected:c?`scores`:`analysis`,onSelect:()=>void 0,startOpen:!0,top:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-list-top`,children:/* @__PURE__ */ (0,F.jsx)(er,{view:`multi`,onChange:e.onView})}),empty:_,children:i===null?n===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,role:`status`,children:`正在读取成绩…`}):c?/* @__PURE__ */ (0,F.jsx)(Zn,{book:n,state:t,hidden:d,onHide:g,disabled:e.disabled,run:e.run,onClose:()=>u(!1),onBook:r,onOpenContest:e.onOpenContest}):/* @__PURE__ */ (0,F.jsx)(sr,{book:n,contests:p,hidden:d,onHide:g,disabled:e.disabled,onPick:e.onPick,onManage:()=>u(!0)}):/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-error`,role:`alert`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{children:i})})})}function sr(e){let{book:t,contests:n}=e,[r,i]=(0,l.useState)(``),[a,o]=(0,l.useState)(void 0),[s,c]=(0,l.useState)(/* @__PURE__ */ new Set),u=(0,l.useMemo)(()=>new Set(n.flatMap(e=>e.rows.map(e=>e.person))),[n]),d=(0,l.useMemo)(()=>new Map(t.people.map((t,n)=>[t.id,e.hidden?`学生 ${n+1}`:t.name])),[t,e.hidden]),f=u.has(r)?r:void 0,p=(0,l.useMemo)(()=>Un(t,n,f),[t,n,f]),m=(0,l.useMemo)(()=>Wn(t,n,f),[t,n,f]),h=a===void 0?p[0]?.name:a??void 0,g=(0,l.useMemo)(()=>h===void 0||f!==void 0?[]:Gn(t,n,h),[t,n,h,f]),_=/* @__PURE__ */ (0,F.jsxs)(gt,{title:`多场分析`,note:n.length===0?`把自己办的多场比赛放在一起，找出薄弱点，决定下一场出什么题`:`${n.length} 场比赛，${u.size} 人，${n.reduce((e,t)=>e+t.problems.length,0)} 道题。没有参加的场次不计入`,children:[n.length===0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,"aria-label":`查看谁的成绩`,value:f??``,onChange:e=>i(e.target.value),children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:`全体学生`}),t.people.filter(({id:e})=>u.has(e)).map(({id:e})=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:d.get(e)},e))]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:e.hidden,onChange:t=>e.onHide(t.target.checked)}),`隐藏姓名`]})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onManage,children:`成绩与对照表`})]});if(n.length===0)return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[_,/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:t.contests.length===0?`还没有可以分析的成绩`:`没有选中比赛`}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-text`,children:t.contests.length===0?`在「比赛方案」中选中一场结束的比赛，在「赛后分析」里勾选「同时保存每个人的成绩」再开始分析。以前分析过的比赛没有保存每个人的成绩，需要重新分析一次。`:`在左侧勾选要计入的比赛。`})]})]});let v=p.filter(Kn),y=v.filter(({name:e})=>!s.has(e)),b=n.flatMap(e=>e.problems).filter(({topics:e})=>e.length===0).length,x=t.suggestions.filter(({ids:e})=>e.every(e=>u.has(e))).length,S=e=>{let r=Gn(t,n,e.name);return`，${r.filter(e=>e.total.rate<Rn).length} / ${r.length} 人低于 ${Qn(Rn)}`},C=e=>[`平均 ${Qn(e.total.rate)}${f===void 0?S(e):``}。考过 ${e.problems} 道`,...e.total.difficulty===void 0?[]:[`难度 ${tr(e.total.difficulty)}`],...qn(e)?[`题少，仅供参考`]:[]].join(`，`);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[_,x===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-warn`,children:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`有 `,x,` 组用户名可能是同一个学生，确认前按不同的人计算。请到「成绩与对照表」核对。`]})}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-section-head`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`各知识点的得分率`}),/* @__PURE__ */ (0,F.jsx)(ar,{})]}),p.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`这些比赛的题目都没有知识点。`}):/* @__PURE__ */ (0,F.jsx)(rr,{contests:n,label:`各知识点的得分率`,children:p.flatMap(e=>[/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsxs)(`th`,{scope:`row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,"aria-expanded":e.name===h,onClick:()=>o(e.name===h?null:e.name),children:e.name}),/* @__PURE__ */ (0,F.jsxs)(`small`,{children:[e.problems,` 道`]})]}),e.cells.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(nr,{cell:e,detail:!0},n[t].id)),/* @__PURE__ */ (0,F.jsx)(nr,{cell:e.total,weak:Kn(e)})]},e.name),...e.name===h?e.topics.map(t=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{className:`is-part`,children:[/* @__PURE__ */ (0,F.jsxs)(`th`,{scope:`row`,children:[t.name,/* @__PURE__ */ (0,F.jsxs)(`small`,{children:[t.problems,` 道`]})]}),t.cells.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(nr,{cell:e,detail:!0},n[t].id)),/* @__PURE__ */ (0,F.jsx)(nr,{cell:t.total,weak:Kn(t)})]},`${e.name} ${t.name}`)):[]])}),b===0?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`有 `,b,` 道题没有知识点或已经找不到，没有计入上表。`]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`薄弱点`}),v.length===0?/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`没有合计低于 `,Qn(Rn),` 且考过 2 道以上的知识点。`]}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`ol`,{className:`aho-rows aho-weak`,children:v.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.name}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:C(e)}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:!s.has(e.name),onChange:()=>c(new Set(s.has(e.name)?[...s].filter(t=>t!==e.name):[...s,e.name]))}),`选入`]})]},e.name))}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:e.disabled||y.length===0,onClick:()=>e.onPick({groups:y.map(Jn),note:`条件来自多场分析的薄弱点：${y.map(e=>`${e.name}（平均 ${Qn(e.total.rate)}）`).join(`、`)}。最低难度比考过的低 1，可以直接修改。`}),children:`按选中的薄弱点组卷`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`带着知识点与难度条件打开「新建比赛」，条件可以再改。`})]})]})]}),g.length===0||h===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-section-head`,children:[/* @__PURE__ */ (0,F.jsxs)(`h3`,{children:[h,`：每个学生`]}),/* @__PURE__ */ (0,F.jsx)(ar,{})]}),/* @__PURE__ */ (0,F.jsx)(rr,{contests:n,label:`${h}：每个学生的得分率`,last:`相对全体的变化`,children:g.map(e=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsx)(`th`,{scope:`row`,children:d.get(e.person.id)}),e.cells.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(nr,{cell:e},n[t].id)),/* @__PURE__ */ (0,F.jsx)(nr,{cell:e.total,weak:Kn(e)}),/* @__PURE__ */ (0,F.jsx)(`td`,{children:e.change===null?`场次不够`:e.change>0?`+${e.change}`:e.change<0?`−${-e.change}`:`0`})]},e.person.id))}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`变化是考过这类题的最后两场与全体平均的差，减去最初两场的差，单位为百分点，以减少各场题目难度不同的影响。至少要有 4 场考过，并且这几场都参加了。`})]}),m.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`各难度等级的得分率`}),/* @__PURE__ */ (0,F.jsx)(rr,{contests:n,label:`各难度等级的得分率`,children:m.map(e=>/* @__PURE__ */ (0,F.jsxs)(`tr`,{children:[/* @__PURE__ */ (0,F.jsxs)(`th`,{scope:`row`,children:[e.name,/* @__PURE__ */ (0,F.jsxs)(`small`,{children:[e.range,`，`,e.problems,` 道`]})]}),e.cells.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(nr,{cell:e},n[t].id)),/* @__PURE__ */ (0,F.jsx)(nr,{cell:e.total})]},e.name))})]})]})}function cr(e,t=[]){if(e===void 0)return`找不到这道题`;let{difficulty:n,tags:r=[]}=e.badges;return[n===void 0?`难度未填`:`难度 ${n}`,...r.length===0?[]:[r.join(`、`)],...t.length===0?[]:[`用过：${t.join(`、`)}`]].join(`，`)}function lr(e){let t=Number(e.count.trim());if(!Number.isInteger(t)||t<1||t>100)return`题数需为 1–100 之间的整数`;let[n,r]=[e.min,e.max].map(e=>e.trim()===``?void 0:Number(e.trim()));return[n,r].some(e=>e!==void 0&&!(e>=0&&e<=10))?`难度需为 0–10 之间的数`:n!==void 0&&r!==void 0&&n>r?`最低难度不能高于最高难度`:{count:t,...n===void 0?{}:{min:n},...r===void 0?{}:{max:r},tags:e.tags}}function ur({count:e,min:t,max:n,tags:r=[]},i){return{key:i,count:String(e),min:t===void 0?``:String(t),max:n===void 0?``:String(n),tags:r}}function dr(e){let[t,n]=(0,l.useState)(e.start?.groups.map(ur)??[{key:0,count:`4`,min:``,max:``,tags:[]}]),[r,i]=(0,l.useState)(!1),[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)([]),[u,d]=(0,l.useState)(!1),f=(0,l.useMemo)(()=>[...new Set(e.problems.flatMap(e=>e.badges.tags))].sort((e,t)=>e.localeCompare(t,`zh-CN`)),[e.problems]),p=(e,r)=>{n(t.map(t=>t.key===e?{...t,...r}:t)),d(!1)};return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`按条件选题`}),e.start===void 0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.start.note})}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-pick-groups`,children:t.map((r,i)=>/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,role:`group`,"aria-label":`第 ${i+1} 组条件`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`题数`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`numeric`,value:r.count,onChange:e=>p(r.key,{count:e.target.value})})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`难度等级`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:e.levels.find(e=>r.min===String(e.min)&&r.max===String(e.max))?.name??``,onChange:t=>{let n=e.levels.find(e=>e.name===t.target.value);p(r.key,n===void 0?{min:``,max:``}:{min:String(n.min),max:String(n.max)})},children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:r.min===``&&r.max===``?`不限`:`自定`}),e.levels.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.name,children:e.name},e.name))]})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`最低难度`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:r.min,placeholder:`不限`,onChange:e=>p(r.key,{min:e.target.value})})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`最高难度`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:r.max,placeholder:`不限`,onChange:e=>p(r.key,{max:e.target.value})})]}),/* @__PURE__ */ (0,F.jsx)($t,{className:`is-tags`,label:`知识点`,preset:e.topics,all:!0,unlisted:f,value:r.tags,placeholder:`不限`,onChange:e=>p(r.key,{tags:e})}),t.length===1?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,"aria-label":`删除第 ${i+1} 组条件`,title:`删除这组条件`,onClick:()=>{n(t.filter(e=>e.key!==r.key)),d(!1)},children:/* @__PURE__ */ (0,F.jsx)(Xe,{size:13})})]},r.key))}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:t.length>=20,onClick:()=>{n([...t,{key:Math.max(...t.map(e=>e.key))+1,count:`1`,min:``,max:``,tags:[]}]),d(!1)},children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`添加一组条件`]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:r,onChange:e=>{i(e.target.checked),d(!1)}}),`允许选其他比赛用过的题`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:e.disabled,onClick:()=>{let n=[];for(let[e,r]of t.entries()){let i=lr(r);if(typeof i==`string`){o(t.length===1?i:`第 ${e+1} 组：${i}`);return}n.push(i)}o(null),e.run(`contest-pick`,`按条件选题`,{kind:`contest-pick`,groups:n,repeat:r,...e.contestId===void 0?{}:{id:e.contestId}},({picked:t})=>{if(t===void 0)return;c(t.map((e,t)=>D(n[t],e)).filter(e=>e!==``));let r=t.flatMap(e=>e.problems);r.length!==0&&(d(!0),e.onPick(r))})},children:[/* @__PURE__ */ (0,F.jsx)(We,{size:13}),u?`换一批`:`选题`]})]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`难度为 0–10，选了多个知识点时满足一个即可。只选题面、标程与数据齐全的题，选中的题会替换下面的选择。`}),a===null?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-error`,children:a}),s.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e))]})}let fr=Object.keys(b);function pr(e){let{groups:t,topics:n}=e.preset,[r,i]=(0,l.useState)(null),[a,o]=(0,l.useState)(!1),s=r===null||r===`new`?r:t.find(e=>e.id===r.id)??null;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`知识点大类`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[t.map(e=>{let{className:t,style:r}=Bt(e.color),a=s!==null&&s!==`new`&&s.id===e.id;return/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`${t} is-choice${a?` is-active`:``}`,style:r,"aria-expanded":a,title:`修改${e.name}`,onClick:()=>i(a?null:e),children:[e.name,/* @__PURE__ */ (0,F.jsx)(`small`,{children:n.filter(t=>t.group===e.name).length})]},e.id)}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>i(`new`),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:11}),`添加大类`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:a?`aho-btn small danger is-confirm`:`aho-btn small`,disabled:e.disabled,onBlur:()=>o(!1),onClick:()=>{a&&e.run(`topic-group-reset`,`恢复默认的大类`,{kind:`topic-group-reset`}).then(e=>{e&&i(null)}),o(!a)},children:a?`确认删除自己的大类并还原归类？`:`恢复默认`})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`点击大类可以改名或换颜色。题目列表中的标签用所属大类的颜色，所有预设共用。`}),s===null?null:/* @__PURE__ */ (0,F.jsx)(mr,{...e,group:s===`new`?void 0:s,onClose:()=>i(null)},s===`new`?``:s.id)]})}function mr(e){let{group:t,disabled:n,run:r,onClose:i}=e,[a,o]=(0,l.useState)(t?.name??``),[s,c]=(0,l.useState)(t?.color??fr.find(t=>e.preset.groups.every(e=>e.color!==t))??`blue`),[u,d]=(0,l.useState)(!1),f=Bt(s),p=async()=>{await r(`topic-group-save`,`保存大类 ${a}`,{kind:`topic-group-save`,...t===void 0?{}:{group:t.id},name:a,color:s})&&i()},m=async e=>{await r(`topic-group-delete`,`删除大类 ${a}`,{kind:`topic-group-delete`,group:e})&&i()};return/* @__PURE__ */ (0,F.jsxs)(`form`,{className:`aho-preset-editor`,onSubmit:e=>{e.preventDefault(),p()},children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:t===void 0?`新大类的名称`:`名称`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:a,maxLength:40,disabled:n,onChange:e=>o(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`效果`}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:/* @__PURE__ */ (0,F.jsx)(`span`,{className:f.className,style:f.style,children:a.trim()||`标签`})})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field aho-swatch-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`颜色`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-swatches`,role:`radiogroup`,"aria-label":`颜色`,children:fr.map(e=>{let t=Bt(e);return/* @__PURE__ */ (0,F.jsx)(`label`,{className:t.className,style:t.style,title:b[e].label,children:/* @__PURE__ */ (0,F.jsx)(`input`,{type:`radio`,name:`aho-group-color`,"aria-label":b[e].label,checked:s===e,disabled:n,onChange:()=>c(e)})},e)})})]})]}),t?.fallback===!0?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`没有大类的知识点放在这里，所以它不能删除。`}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:n||a.trim()===``,children:`保存`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:i,children:`取消`}),t===void 0||t.fallback?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:u?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:n,onBlur:()=>d(!1),onClick:()=>{u&&m(t.id),d(!u)},children:u?`确认删除？其中的知识点会保留`:`删除`})]})]})}function hr(e,t){return e.find(e=>t>=e.min&&t<=e.max)?.name??`未分级`}let gr=e=>e.split(/[,，、\n]/).map(e=>e.trim()).filter(e=>e!==``);function _r(e){let{preset:t,problems:n,disabled:r,run:i}=e,{topics:a,levels:o,builtin:s}=t,[c,u]=(0,l.useState)(``),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(!1),h=ft(),{byTopic:g,unknown:_}=(0,l.useMemo)(()=>{let e=E(a),t=new Set(a.map(e=>e.name)),r=/* @__PURE__ */ new Map;for(let t of n)for(let n of new Set(t.badges.tags.map(e)))r.set(n,[...r.get(n)??[],t]);return{byTopic:r,unknown:[...r.keys()].filter(e=>!t.has(e))}},[a,n]),v=T(c),y=a.filter(e=>v===``||[e.name,...e.aliases,e.group,hr(o,e.difficulty)].some(e=>T(e).includes(v))),b=t.groups.filter(e=>y.some(t=>t.group===e.name)),x=b.flatMap(e=>y.filter(t=>t.group===e.name).map(e=>e.id)),S=a.filter(e=>h.picked.has(e.id)),C=(t,n)=>/* @__PURE__ */ (0,F.jsx)(br,{...e,topic:t,initialName:n,related:t===void 0?[]:g.get(t.name)??[],onClose:()=>f(null)},t?.id??n);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:`${t.name}的知识点与难度`,note:s?`名称、别名与大类由所有预设共用，可以修改。难度、收录范围与等级要先复制一份预设再改。`:`名称、别名与大类由所有预设共用，难度、收录范围与等级只属于这套预设。`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onBack,children:[/* @__PURE__ */ (0,F.jsx)(at,{size:13}),`返回预设`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:r,onClick:()=>f({name:``}),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`添加知识点`]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`难度等级`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[o.map(e=>/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-level`,children:[e.name,/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.min===e.max?e.min:`${e.min}–${e.max}`})]},e.name)),s?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>m(!p),children:p?`收起`:`调整`})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`等级只是给 0–`,10,` 的区间起名，题目保存的始终是数字。调整后，按等级组卷立即使用新的范围。`]}),p?/* @__PURE__ */ (0,F.jsx)(yr,{preset:t,disabled:r,run:i,onClose:()=>m(!1)}):null]}),/* @__PURE__ */ (0,F.jsx)(pr,{preset:t,disabled:r,run:i}),d!==null&&`name`in d?C(void 0,d.name):null,_.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`题目中有、列表里没有的标签`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:_.map(e=>/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn small`,title:`添加为知识点`,onClick:()=>f({name:e}),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:11}),e]},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`search`,"aria-label":`查找知识点`,placeholder:`按名称、别名、分类或等级查找`,value:c,onChange:e=>u(e.target.value)}),y.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`没有找到，可以添加一个。`}):null,b.map(e=>/* @__PURE__ */ (0,F.jsxs)(`div`,{children:[/* @__PURE__ */ (0,F.jsx)(`h4`,{className:`aho-topic-group`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{...Bt(e.color),children:e.name})}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows aho-topic-ticks`,children:y.filter(t=>t.group===e.name).map(e=>{let t=d!==null&&`topic`in d&&d.topic.id===e.id,n=g.get(e.name)?.length??0;return/* @__PURE__ */ (0,F.jsxs)(`li`,{className:`aho-preset-item${t?` is-open`:``}${e.included?``:` is-off`}`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,"aria-label":`选择 ${e.name}`,checked:h.picked.has(e.id),onChange:t=>h.toggle(e.id,t.nativeEvent.shiftKey?x:void 0)}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:e.name,children:e.name}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,title:e.aliases.join(`、`),children:e.aliases.length===0?``:`别名：${e.aliases.join(`、`)}`}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-preset-state`,children:[e.included?``:`已停用，`,n===0?``:`${n} 道题，`,hr(o,e.difficulty),` `,e.difficulty]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,"aria-label":`编辑${e.name}`,"aria-expanded":t,onClick:()=>f(t?null:{topic:e}),children:t?`收起`:`编辑`}),t?C(e,e.name):null]},e.id)})})]},e.id))]}),S.length===0?null:/* @__PURE__ */ (0,F.jsx)(vr,{...e,picked:S,byTopic:g,onClear:()=>h.set([])},S.map(e=>e.id).join())]})}function vr(e){let{preset:t,picked:n,disabled:r,run:i}=e,[a,o]=(0,l.useState)(null),s=n.find(e=>e.id===a),c=n.filter(e=>e.id!==a),u=[...new Set(c.flatMap(t=>e.byTopic.get(t.name)??[]))],d=r=>{i(`topics-include`,`${r?`启用`:`停用`} ${n.length} 个知识点`,{kind:`topics-include`,preset:t.id,topics:n.map(e=>e.id),included:r}).then(t=>{t&&e.onClear()})};return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock is-inline`,role:`region`,"aria-label":`批量操作知识点`,children:[s===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-window`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`合并知识点`}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`保留`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:s.id,onChange:e=>o(e.target.value),children:n.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name},e.id))})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[c.map(e=>e.name).join(`、`),` 会成为“`,s.name,`”的别名，对所有预设生效。`,u.length===0?`没有题目在用它们。`:`${u.length} 道题的标签会改为“${s.name}”：${u.map(e=>e.name).join(`、`)}`]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn danger is-confirm`,disabled:r,onClick:()=>{i(`topic-merge`,`并入 ${s.name}`,{kind:`topic-merge`,from:c.map(e=>e.id),into:s.id,retag:u.map(e=>e.path)}).then(t=>{t&&e.onClear()})},children:[`确认合并 `,c.length,` 个`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>o(null),children:`取消`})]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-bar`,children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{children:[`已选 `,n.length,` 个知识点`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:r||t.builtin||n.every(e=>e.included),title:t.builtin?`内置预设不能改，请先复制一份`:void 0,onClick:()=>d(!0),children:`启用`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:r||t.builtin||n.every(e=>!e.included),title:t.builtin?`内置预设不能改，请先复制一份`:void 0,onClick:()=>d(!1),children:`停用`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:r||n.length<2,onClick:()=>o(s===void 0?n[0].id:null),children:`合并`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:e.onClear,children:`清除`})]})]})}function yr(e){let[t,n]=(0,l.useState)(e.preset.levels.map((e,t)=>({key:t,name:e.name,min:String(e.min),max:String(e.max)}))),r=(e,r)=>n(t.map(t=>t.key===e?{...t,...r}:t)),i=async t=>{await e.run(`preset-save:levels`,t===null?`恢复难度等级`:`保存难度等级`,{kind:`preset-save`,id:e.preset.id,item:`levels`,value:t})&&e.onClose()},a=t.length>0&&t.every(e=>e.name.trim()!==``&&e.min.trim()!==``&&e.max.trim()!==``);return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-pick-groups`,children:[t.map(e=>/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`名称`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:e.name,onChange:t=>r(e.key,{name:t.target.value})})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`最低`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:e.min,onChange:t=>r(e.key,{min:t.target.value})})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`最高`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:e.max,onChange:t=>r(e.key,{max:t.target.value})})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>n(t.filter(t=>t.key!==e.key)),children:`删除`})]},e.key)),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:e.disabled||!a,onClick:()=>void i(t.map(e=>({name:e.name,min:Number(e.min),max:Number(e.max)}))),children:`保存等级`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:t.length>10,onClick:()=>n([...t,{key:Math.max(-1,...t.map(e=>e.key))+1,name:``,min:``,max:``}]),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`加一级`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>void i(null),disabled:e.disabled,children:`恢复默认`})]})]})}function br(e){let{preset:t,topic:n,related:r,disabled:i,run:a}=e,[o,s]=(0,l.useState)(e.initialName),[c,u]=(0,l.useState)((n?.aliases??[]).join(`、`)),[d,f]=(0,l.useState)(n===void 0?``:String(n.difficulty)),[p,m]=(0,l.useState)(t.groups.find(e=>e.name===(n?.group??`自己添加`))?.id??t.groups.find(e=>e.fallback).id),[h,g]=(0,l.useState)(n?.included??!0),[_,v]=(0,l.useState)(``),[y,b]=(0,l.useState)(/* @__PURE__ */ new Map),[x,S]=(0,l.useState)(!1),C=n===void 0||_.trim()===``?void 0:t.topics.find(e=>e.id!==n.id&&[e.name,...e.aliases].some(e=>T(e)===T(_))),w=C?.name??o.trim(),E=new Set(n===void 0?[]:[n.name,...n.aliases,...gr(c)].map(T)),D=r.filter(e=>e.badges.tags.some(e=>E.has(T(e))&&e!==w)),ee=n!==void 0&&w!==``&&w!==n.name,O=e=>y.get(e.path)??ee,k=D.filter(O).map(e=>e.path),A=k.length===0?``:`并改 ${k.length} 道题的标签`,j=Number(d),te=o.trim()!==``&&d.trim()!==``&&j>=0&&j<=10,ne=async()=>{(C===void 0?await a(`topic-save`,`保存知识点 ${o}`,{kind:`topic-save`,preset:t.id,...n===void 0?{}:{topic:n.id},name:o,aliases:gr(c),difficulty:j,included:h,group:p,retag:k}):await a(`topic-merge`,`把 ${n.name} 并入 ${C.name}`,{kind:`topic-merge`,from:[n.id],into:C.id,retag:k}))&&e.onClose()};return/* @__PURE__ */ (0,F.jsxs)(`form`,{className:n===void 0?`aho-section aho-preset-editor`:`aho-preset-editor`,onSubmit:e=>{e.preventDefault(),ne()},children:[n===void 0?/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`添加知识点`}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`名称`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:o,maxLength:40,disabled:i||C!==void 0,onChange:e=>s(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`别名，用逗号分开`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:c,disabled:i||C!==void 0,onChange:e=>u(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-count`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`难度`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:d,placeholder:`0–10`,disabled:i||C!==void 0||t.builtin&&n!==void 0,onChange:e=>f(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`大类`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:p,disabled:i||C!==void 0,onChange:e=>m(e.target.value),children:t.groups.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name},e.id))})]}),n===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`并入另一个知识点`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,list:`aho-topic-names`,value:_,disabled:i,placeholder:`不合并`,onChange:e=>v(e.target.value)}),/* @__PURE__ */ (0,F.jsx)(`datalist`,{id:`aho-topic-names`,children:t.topics.filter(e=>e.id!==n.id).map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.name},e.id))})]})]}),n===void 0||t.builtin?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:h,disabled:i||C!==void 0,onChange:e=>g(e.target.checked)}),`新题可以使用。停用后旧题的标签不变，仍能按它组卷。`]}),_.trim()!==``&&C===void 0?/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-form-error`,children:[`没有名为“`,_.trim(),`”的知识点`]}):null,ee?/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[`“`,n.name,`”会成为“`,w,`”的别名，组卷时两种写法都能选到。`]}):null,r.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`使用它的 `,r.length,` 道题，它们自己的难度不会改变`]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-picker`,children:r.map(e=>{let t=D.includes(e),n=`难度 ${e.badges.difficulty??`未填`}，标签 ${e.badges.tags.join(`、`)}${t&&e.publications.length>0?`，已发布，改标签后会提示更新 OJ`:``}`;return/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-pick`,children:[t?/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:O(e),disabled:i,onChange:t=>b(new Map(y).set(e.path,t.target.checked))}):null,/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.name}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:n})]},e.path)})}),D.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[`勾选的题会把标签改为“`,w,`”。`]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:i||!te||_.trim()!==``&&C===void 0,children:[C===void 0?`保存`:`合并`,A]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onClose,children:`取消`}),n?.custom===!0?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:x?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:i,onBlur:()=>S(!1),onClick:()=>{x&&a(`topic-delete`,`删除知识点 ${n.name}`,{kind:`topic-delete`,topic:n.id}).then(t=>{t&&e.onClose()}),S(!x)},children:x?`确认从所有预设删除？`:`删除`}):null]})]})}let xr={oi:`OI`,ioi:`IOI`,acm:`ACM`},Sr={points:`按测试点给分`,subtasks:`按子任务给分`,all:`全部通过才算通过`},Cr={file:`文件读写`,standard:`标准输入输出`},wr=e=>e.replace(`c`,`C`),Tr=Object.fromEntries(_.map(e=>[e,wr(e)])),Er=Object.fromEntries(v.map(e=>[e,e===`O0`?`不开优化（-O0）`:`-${e}`]));function Dr(e){return{java:e(`java`),kotlin:e(`kotlin`),python:e(`python`)}}let Or={code:{use:`标程、暴力、错解和题解中的 C++ 代码`,editing:`保存时按预设的 C++ 标准检查能否编译。`},editorial:{use:`题解的小节与固定文字`,editing:`用 Markdown 书写，{{ }} 中是给 agent 的填写说明。`},statement:{use:`题面的固定文字与附加小节`,editing:`可以增加小节和固定文字。题目描述、输入格式、输出格式、数据范围这几个名称不能改，打包时按它们拆分题面。`},requirements:{use:`agent 出题前必须读的要求，优先于内置规范`,editing:`例如测试点数量、分档习惯、缺省时限与内存。数据、答案与标程的正确性检查不受它影响。`},misleading:{use:`开启误导向样例解释时，agent 按它写`,editing:`每句话属实、不让题意有歧义、错解被数据卡住、题解点明陷阱，这几条由规范与检查保证，改了提示词也有效。`},contest:{use:`发布比赛到 OJ 时填写的说明`,editing:`可以使用 {{比赛名称}}、{{题数}}、{{赛制}}、{{开始时间}}、{{结束时间}}、{{时长}}，发布时自动填入，预演时可以看到结果。`}},kr=Object.keys(f);function Ar(e,t){let{current:n,list:r}=e.presets;return r.find(e=>e.id===t)??r.find(e=>e.id===n)??r[0]}function jr(e){let{state:t,run:n}=e,{current:r,list:i}=t.presets,a=e.busy!==null,[o,s]=(0,l.useState)(null),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(!1),h=Ar(t,o??void 0);(0,l.useEffect)(()=>{let e=!0;return ce(h.id).then(t=>{e&&(t.ok&&u(t.value),f(t.ok?null:t.error))}),()=>{e=!1}},[h.id,t]);let g=c?.id===h.id?c:null;return/* @__PURE__ */ (0,F.jsx)(mt,{label:`预设列表`,items:i.map(e=>({key:e.id,title:e.name,...e.id===r?{meta:`正在使用`}:e.builtin?{meta:`内置`}:{},extra:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-item-note`,children:e.summary})})),selected:h.id,onSelect:e=>{s(e),m(!1)},children:g===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:d===null?`aho-hint`:`aho-form-error`,children:d??`正在读取`}):p?/* @__PURE__ */ (0,F.jsx)(_r,{preset:g,problems:t.problems,disabled:a,run:n,onBack:()=>m(!1)},g.id):/* @__PURE__ */ (0,F.jsx)(Mr,{preset:g,current:r,disabled:a,run:n,onSelect:s,onKnowledge:()=>m(!0)},g.id)})}function Mr(e){let{preset:t,disabled:n,run:r}=e,{id:i,name:a,builtin:o,baseName:s,rules:c,parts:u,cover:d,texts:p,levels:m,topics:h}=t,[_,v]=(0,l.useState)(null),[y,b]=(0,l.useState)(!1),[x,S]=(0,l.useState)(null),C=async()=>{if(_===null)return;let t;await r(`preset-${_.verb}`,_.verb===`copy`?`复制预设 ${a}`:`重命名预设 ${a}`,{kind:`preset-${_.verb}`,id:i,name:_.name},e=>{t=e.id})&&(v(null),t!==void 0&&e.onSelect(t))},w=async(e,t,n)=>{await r(`preset-save:${e}`,`${n===null?`恢复`:`保存`}${t}`,{kind:`preset-save`,id:i,item:e,value:n})&&S(null)},T=(n,r,i,a)=>{let c=t.changed.includes(n),l=n===`knowledge`?e.onKnowledge:()=>S(x===n?null:n);return/* @__PURE__ */ (0,F.jsxs)(`li`,{className:x===n?`aho-preset-item is-open`:`aho-preset-item`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:r}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:i}),o?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:c?`aho-preset-state is-changed`:`aho-preset-state`,children:c?`已修改`:n===`code`?`没有设置`:`沿用 ${s}`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,"aria-label":`${o?`查看`:`修改`}${r}`,"aria-expanded":n===`knowledge`?void 0:x===n,onClick:l,children:x===n?`收起`:o?`查看`:`修改`}),x===n?a:null]},n)},E={readOnly:o,disabled:n,onCancel:()=>S(null)};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:a,note:o?`内置预设不能修改，复制一份后再改。`:`新写的内容按它生成，已有的文件不变。没有改过的项目沿用 ${s}。`,children:[i===e.current?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`正在使用`}):/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n,onClick:()=>void r(`preset-use`,`使用预设 ${a}`,{kind:`preset-use`,id:i}),children:`使用`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>v({verb:`copy`,name:`${a} 副本`}),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`复制`]}),o?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>v({verb:`rename`,name:a}),children:`重命名`}),o||i===`mine`?null:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:y?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:n,onBlur:()=>b(!1),onClick:()=>{y&&r(`preset-delete`,`删除预设 ${a}`,{kind:`preset-delete`,id:i}),b(!y)},children:[/* @__PURE__ */ (0,F.jsx)(Xe,{size:13}),y?`确认删除？`:`删除`]})]}),_===null?null:/* @__PURE__ */ (0,F.jsxs)(`form`,{className:`aho-section aho-row`,onSubmit:e=>{e.preventDefault(),C()},children:[/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,"aria-label":`预设名称`,autoFocus:!0,maxLength:40,value:_.name,onChange:e=>v({..._,name:e.target.value})}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:n||_.name.trim()===``,children:_.verb===`copy`?`新建`:`保存`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>v(null),children:`取消`})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsxs)(`ul`,{className:`aho-rows`,children:[T(`rules`,`赛制与评测`,`${xr[c.contest]} 赛制，${Sr[c.scoring]}，${Cr[c.io]}，${wr(c.cppStandard)} -${c.optimize}`,/* @__PURE__ */ (0,F.jsx)(Fr,{...E,rules:c,changed:t.changed.includes(`rules`),onSave:e=>void w(`rules`,`赛制与评测`,e)})),T(`parts`,`题面包含的部分`,`${kr.filter(e=>!u.hide.includes(e)).map(e=>f[e]).join(`、`)||`只有固定的部分`}${u.misleading?`，样例解释误导向`:``}`,/* @__PURE__ */ (0,F.jsx)(Ir,{...E,parts:u,changed:t.changed.includes(`parts`),onSave:e=>void w(`parts`,`题面包含的部分`,e)})),[`code`,`editorial`,`statement`,`requirements`,`misleading`].map(e=>T(e,g[e],Or[e].use,/* @__PURE__ */ (0,F.jsx)(Pr,{...E,kind:e,preset:t,onSave:t=>void w(e,g[e],t)}))),T(`cover`,`封面与注意事项`,`试卷第一页的文字，${d.notes.length} 条注意事项`,/* @__PURE__ */ (0,F.jsx)(Lr,{...E,cover:d,changed:t.changed.includes(`cover`),onSave:e=>void w(`cover`,`封面与注意事项`,e)})),T(`contest`,g.contest,Or.contest.use,/* @__PURE__ */ (0,F.jsx)(Pr,{...E,kind:`contest`,preset:t,onSave:e=>void w(`contest`,g.contest,e)})),T(`knowledge`,`知识点与难度`,`${m.map(e=>e.name).join(`、`)}，收录 ${h.filter(e=>e.included).length} 个知识点`)]}),p.code.text===``&&o?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`内置预设没有代码模板，agent 按题目需要书写。`}):null]})]})}function Nr(e){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:e.disabled,onClick:e.onSave,children:`保存`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:e.disabled,onClick:e.onCancel,children:`取消`}),e.changed?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn danger`,disabled:e.disabled,onClick:e.onReset,children:`恢复默认`}):null]})}function Pr(e){let{kind:t,preset:n,readOnly:r}=e,{text:i,example:a,path:o}=n.texts[t],[s,c]=(0,l.useState)(i===``&&!r?a:i);return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-preset-editor`,children:[/* @__PURE__ */ (0,F.jsx)(`textarea`,{className:`aho-input aho-textarea aho-source`,"aria-label":g[t],rows:t===`requirements`||t===`contest`?10:18,spellCheck:!1,readOnly:r,value:s,placeholder:r?`没有设置`:void 0,disabled:e.disabled,onChange:e=>c(e.target.value)}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[Or[t].editing,n.changed.includes(t)||r&&i!==``?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[`位置：`,/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:o})]}):null]}),r?null:/* @__PURE__ */ (0,F.jsx)(Nr,{disabled:e.disabled,changed:n.changed.includes(t),onReset:()=>e.onSave(null),onCancel:e.onCancel,onSave:()=>e.onSave(s)})]})}function Fr(e){let[t,n]=(0,l.useState)(e.rules),[r,i]=(0,l.useState)(()=>Dr(t=>String(e.rules.timeFactors[t]))),a=(r,i,a)=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:i}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:t[r],disabled:e.disabled||e.readOnly,onChange:e=>n({...t,[r]:e.target.value}),children:Object.entries(a).map(([e,t])=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:t},e))})]});return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-preset-editor`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[a(`scoring`,`新题计分`,Sr),a(`io`,`新题读写`,Cr),a(`contest`,`发布比赛时默认选`,xr),a(`cppStandard`,`新题的 C++ 标准`,Tr),a(`optimize`,`新题的优化级别`,Er),Object.keys(y).map(t=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[y[t],` 的时限是 C++ 的几倍`]}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`number`,min:1,max:10,step:.5,value:r[t],disabled:e.disabled||e.readOnly,onChange:e=>i({...r,[t]:e.target.value})})]},t))]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`只决定新题的默认值，已有的题目不变，发布时仍可改选赛制。赛制为 ACM 时，试卷封面改为题目列表。`}),e.readOnly?null:/* @__PURE__ */ (0,F.jsx)(Nr,{disabled:e.disabled,changed:e.changed,onReset:()=>e.onSave(null),onCancel:e.onCancel,onSave:()=>e.onSave({...t,timeFactors:Dr(e=>Number(r[e]))})})]})}function Ir(e){let[t,n]=(0,l.useState)(e.parts.hide),[r,i]=(0,l.useState)(e.parts.misleading),a=e.disabled||e.readOnly,o=!t.includes(`explanation`);return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-preset-editor`,children:[/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:kr.map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:!t.includes(e),disabled:a,onChange:r=>n(r.target.checked?t.filter(t=>t!==e):[...t,e])}),f[e]]},e))}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:r&&o,disabled:a||!o,onChange:e=>i(e.target.checked)}),`样例解释误导向：顺着一种自然的错误做法讲`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`题目描述、输入格式、输出格式、样例与数据范围总是保留。只决定新题怎样写，已有的题目在「预览题面」中单独选择。`}),e.readOnly?null:/* @__PURE__ */ (0,F.jsx)(Nr,{disabled:e.disabled,changed:e.changed,onReset:()=>e.onSave(null),onCancel:e.onCancel,onSave:()=>e.onSave({hide:t,misleading:r&&o})})]})}function Lr(e){let[t,n]=(0,l.useState)(e.cover.subtitle),[r,i]=(0,l.useState)(e.cover.level),[a,o]=(0,l.useState)(e.cover.notes.join(`
`)),s=e.disabled||e.readOnly;return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-preset-editor`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`缺省副标题`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:t,disabled:s,placeholder:`不显示`,onChange:e=>n(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`缺省级别`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:r,disabled:s,placeholder:`不显示`,onChange:e=>i(e.target.value)})]})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`注意事项，每行一条`}),/* @__PURE__ */ (0,F.jsx)(`textarea`,{className:`aho-input aho-textarea`,rows:11,readOnly:e.readOnly,disabled:e.disabled,value:a,onChange:e=>o(e.target.value)})]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`特殊符号会原样显示。每场比赛可以在比赛方案中另写副标题、级别与考试时间。`}),e.readOnly?null:/* @__PURE__ */ (0,F.jsx)(Nr,{disabled:e.disabled,changed:e.changed,onReset:()=>e.onSave(null),onCancel:e.onCancel,onSave:()=>e.onSave({subtitle:t,level:r,notes:a.split(`
`)})})]})}function Rr(e,t){return h[e].includes(t)?t:h[e][0]??`oi`}let zr={hydro:`开始时间按 Hydro 账号设置的时区理解。`,hoj:`开始时间按本机时区理解，比赛创建后默认对选手隐藏。`,domjudge:`开始时间按本机时区理解，参赛队在开始前一小时能看到比赛，开始后能看到题目。`,qduoj:`开始时间按本机时区理解，比赛创建后默认对选手隐藏。题目会复制一份放进比赛，之后更新原题不会改动比赛中的副本。`,uoj:`开始时间按本机时区理解，比赛创建后立即出现在比赛列表中，不计 rating。题目按编号从小到大排列。`};function Br(e){let t=e.problems.filter(t=>e.names.includes(t.name)&&t.badges.partial).map(e=>Et(e.name).title);return t.length===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-warn`,children:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[t.join(`、`),` 有部分分，与`,e.reason,`不一致。题目不会被改动，请确认是否继续使用。`]})})}function Vr(e){let{picked:t,disabled:n,run:r}=e,[i,a]=(0,l.useState)(!1),o=async()=>{for(let{id:e,title:n}of t)if(!await r(`contest-delete:${e}`,`删除比赛 ${n}`,{kind:`contest-delete`,id:e}))return};return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock`,role:`region`,"aria-label":`批量操作比赛`,children:[i?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-window`,children:[/* @__PURE__ */ (0,F.jsxs)(`h3`,{children:[`删除 `,t.length,` 场比赛？`]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:`会删除方案、赛后分析与保存的成绩，不能撤回。题目与 OJ 上的比赛不受影响。`}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:t.map(e=>e.title).join(`、`)}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn danger is-confirm`,disabled:n,onClick:()=>void o(),children:[`确认删除 `,t.length,` 场`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>a(!1),children:`取消`})]})]}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-bar`,children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{children:[`已选 `,t.length,` 场比赛`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n,onClick:()=>void r(`batch`,`批量构建`,{kind:`batch-contest-build`,ids:t.map(e=>e.id)}).then(t=>{t&&e.onClear()}),children:`构建`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn danger`,disabled:n,"aria-expanded":i,onClick:()=>a(!i),children:`删除`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:e.onClear,children:`清除`})]})]})}function Hr(e){let{contest:t,disabled:n}=e,{profiles:r,activeProfileId:i}=e.state.oj,[a,o]=(0,l.useState)(i||(r[0]?.id??``)),[s,c]=(0,l.useState)(``),[u,d]=(0,l.useState)(`4`),f=Ar(e.state,t.preset),[p,m]=(0,l.useState)(null),[g,_]=(0,l.useState)(``),[v,y]=(0,l.useState)(null),b=r.find(e=>e.id===a);if(b===void 0)return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`还没有可用的 OJ 连接。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:e.onConnect,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新增连接`]})]});let x=Rr(b.kind,p??f.rules.contest),S=e.state.credentials[b.id]?.configured===!0,C=v===t.updatedAt,w=s!==``&&Number(u)>0,T=e=>({kind:`contest-publish`,id:t.id,profileId:b.id,start:s,durationHours:Number(u),rule:x,pids:g.split(/[\s,，、]+/).filter(e=>e!==``),dryRun:e}),E=e=>t=>{e(t.target.value),y(null)},D=/* @__PURE__ */ (0,F.jsx)(jt,{profiles:r,value:b.id,disabled:n,onChange:e=>{o(e),y(null)}});if(b.kind===`syncoj`)return/* @__PURE__ */ (0,F.jsx)(At,{profile:b,source:{plan:t.id,name:t.title},configured:S,disabled:n,run:e.run,children:D},`${b.id} ${t.updatedAt}`);let ee=e.state.problems.filter(e=>t.problems.includes(e.name)).sort((e,n)=>t.problems.indexOf(e.name)-t.problems.indexOf(n.name));return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(Ln,{profile:b,problems:ee,configured:S,disabled:n,run:e.run},`${b.id} ${t.id} ${t.updatedAt}`),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[D,/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`开始时间`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`datetime-local`,value:s,disabled:n,onChange:E(c)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`时长（小时）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`decimal`,value:u,disabled:n,onChange:E(d)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`赛制`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:x,disabled:n,onChange:E(e=>m(e)),children:h[b.kind].map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:xr[e]},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`题目编号（按上面的顺序）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:g,disabled:n,onChange:E(_),placeholder:b.kind===`uoj`?`使用发布时 UOJ 分配的编号`:`使用发布时的编号或 spec.json 中的 pid`})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:n||!w,onClick:()=>void e.run(`contest-preview:${t.id}`,`预演创建比赛 ${t.title}`,T(!0)).then(e=>y(e?t.updatedAt:null)),children:`预演`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:C?`aho-btn primary`:`aho-btn`,disabled:n||!w||!C||!S,onClick:()=>{y(null),e.run(`contest-publish:${t.id}`,`创建比赛 ${t.title}`,T(!1))},children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认创建`]})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[S?`题目要先发布到这个 OJ。先预演核对，再确认创建，预演不会发送任何内容。`:`此连接还没有登录：可以先预演，在下面登录后再创建。`,`赛制默认取自模板预设「${f.name}」。`,zr[b.kind]]}),x===`acm`?/* @__PURE__ */ (0,F.jsx)(Br,{names:t.problems,problems:e.state.problems,reason:` ACM 赛制`}):null,S?null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:b,disabled:n,run:e.run})]})}function Ur(e){let t=e.state.contests??[],n=e.state.problems??[],{profiles:r}=e.state.oj,[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(`plans`),[c,u]=(0,l.useState)(void 0),[d,f]=(0,l.useState)(!1),[p,m]=(0,l.useState)(null),[h,g]=(0,l.useState)(null),[_,v]=(0,l.useState)(null),y=ft(),b=e.busy!==null;(0,l.useEffect)(()=>{if(_===null)return;let e=setTimeout(()=>v(null),5e3);return()=>clearTimeout(e)},[_]);let x=e=>{u(e),s(`plans`),a({id:S(t),title:``,problems:[],preset:``,subtitle:``,level:``,time:``}),f(!1),g(null),v(null)},w=e=>{a({id:e.id,title:e.title,problems:[...e.problems],preset:e.preset??``,subtitle:e.subtitle??``,level:e.level??``,time:e.time??``}),f(!0),g(null),v(null)},T=e=>{a(t=>{if(t===null)return t;let n=t.problems.includes(e)?t.problems.filter(t=>t!==e):[...t.problems,e];return{...t,problems:n}})},E=()=>{if(i===null)return;let n=i.id.trim(),r=i.title.trim();n===``?g(`请填写比赛 id`):/\s/.test(n)?g(`比赛 id 不能包含空白字符`):!d&&t.some(e=>e.id===n)?g(`这个比赛 id 已经存在`):r===``?g(`请填写比赛标题`):i.problems.length===0?g(`请至少选择一个题目`):(g(null),e.run(`contest-save:${n}`,`保存比赛方案 ${r}`,{kind:`contest-save`,contest:{...i,id:n,title:r}}).then(e=>{e&&(a(null),m(n))}))},D=t.find(e=>e.id===p)??t[0],ee=[.../* @__PURE__ */ new Set([...n.map(e=>e.name),...i?.problems??[]])],O=new Map(n.map(e=>[e.name,e])),k=C(t,d?i?.id:void 0),A=Ht(e.state),j=Ar(e.state,i?.preset),te=i===null?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-form`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:d?`编辑比赛方案`:`新建比赛方案`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`比赛 id`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,disabled:d,value:i.id,onChange:e=>a({...i,id:e.target.value}),placeholder:`contest-1`}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`本地标识，建议小写短横线`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`比赛标题`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:i.title,onChange:e=>a({...i,title:e.target.value}),placeholder:`例如 2026 春季训练赛 Round 1`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`模板预设`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:i.preset,onChange:e=>a({...i,preset:e.target.value}),children:[/* @__PURE__ */ (0,F.jsxs)(`option`,{value:``,children:[`跟随正在使用的（`,Ar(e.state,void 0).name,`）`]}),e.state.presets.list.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.id,children:e.name},e.id))]}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[`发布时默认选 `,xr[j.rules.contest],` 赛制，为这场比赛新出的题按它写`]})]}),[[`subtitle`,`副标题`,j.cover.subtitle],[`level`,`级别`,j.cover.level],[`time`,`考试时间`,``]].map(([e,t,n])=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:t}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:i[e],placeholder:n===``?e===`time`?`例如 2026 年 8 月 22 日 13:00~16:00`:`不显示`:n,onChange:t=>a({...i,[e]:t.target.value})}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`印在试卷封面上`})]},e))]}),n.length===0?null:/* @__PURE__ */ (0,F.jsx)(dr,{problems:n,contestId:d?i.id:void 0,levels:j.levels,topics:A,disabled:b,run:e.run,start:d?void 0:c,onPick:e=>a(t=>t===null?t:{...t,problems:[...e]})},d?`edit ${i.id}`:`new`),i.problems.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`已选 `,i.problems.length,` 道，按出场顺序`]}),/* @__PURE__ */ (0,F.jsx)(`ol`,{className:`aho-rows`,children:i.problems.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{title:e,children:[t+1,`. `,Et(e).title]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:cr(O.get(e),k.get(e))}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>T(e),children:`移除`})]},e))})]}),j.rules.scoring===`all`?/* @__PURE__ */ (0,F.jsx)(Br,{names:i.problems,problems:n,reason:`预设「${j.name}」`}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`全部题目，可以手动勾选`}),ee.length===0?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`工作台里还没有题目，先到「题目」页刷新。`}):/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-picker`,children:ee.map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-pick`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:i.problems.includes(e),onChange:()=>T(e)}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:e}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:cr(O.get(e),k.get(e))})]},e))})]}),h===null?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-error`,children:h}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-actions`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>a(null),children:`取消`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:b,onClick:E,children:`保存方案`})]})]});if(D===void 0&&te===null)return/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-page`,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-placeholder`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:`还没有比赛方案`}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:`把若干题目组合成一个方案，之后可以一键重新构建。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,onClick:()=>x(),disabled:b,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新建比赛`]})]})});if(o===`multi`&&te===null)return/* @__PURE__ */ (0,F.jsx)(or,{state:e.state,disabled:b,run:e.run,onView:s,onPick:x,onOpenContest:e=>{m(e),s(`plans`)}});let ne=t.filter(e=>y.picked.has(e.id));return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(mt,{label:`比赛列表`,ticks:y,items:t.map(e=>({key:e.id,title:e.title,extra:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-item-note`,children:Dt(e,n)})})),selected:i===null?D?.id:void 0,onSelect:e=>{m(e),a(null),v(null)},forceOpen:i!==null,onBack:()=>a(null),top:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-list-top`,children:[/* @__PURE__ */ (0,F.jsx)(er,{view:`plans`,onChange:e=>{a(null),s(e)}}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>x(),disabled:b,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新建比赛`]})]}),empty:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-list-empty`,children:`保存后显示在这里`}),children:te??(D===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:D.title,note:`${D.id}，模板预设：${Ar(e.state,D.preset).name}，更新于 ${Tt(D.updatedAt)}`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:b,onClick:()=>void e.run(`contest-build:${D.id}`,`构建比赛 ${D.title}`,{kind:`contest-build`,id:D.id}),children:[/* @__PURE__ */ (0,F.jsx)(Ke,{size:13}),`构建整场`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,title:`按比赛顺序把各题题解合并成一份`,disabled:b,onClick:()=>void e.run(`contest-solutions:${D.id}`,`导出题解 ${D.title}`,{kind:`contest-solutions`,id:D.id}),children:[/* @__PURE__ */ (0,F.jsx)(lt,{size:13}),`导出题解`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:b,onClick:()=>w(D),children:`编辑`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:_===D.id?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:b,onClick:()=>{_===D.id?(v(null),e.run(`contest-delete:${D.id}`,`删除比赛 ${D.title}`,{kind:`contest-delete`,id:D.id})):v(D.id)},children:[/* @__PURE__ */ (0,F.jsx)(Xe,{size:13}),_===D.id?`确认删除？`:`删除`]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`题目`}),(D.problems??[]).length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`（未包含题目）`}):/* @__PURE__ */ (0,F.jsx)(`ol`,{className:`aho-rows`,children:(D.problems??[]).map(t=>{let i=n.find(e=>e.name===t);return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{title:t,children:Et(t).title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:i===void 0?`找不到这道题`:Pe(i,r)}),i===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(_t,{label:`出题进度`,steps:Fe(i,r)}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>e.onOpenProblem(t),children:Ae[Ne(i,r)]})]})]},t)})})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`发布整场到 OJ`}),/* @__PURE__ */ (0,F.jsx)(Hr,{state:e.state,contest:D,disabled:b,run:e.run,onConnect:e.onConnect},`${D.id} ${Ar(e.state,D.preset).rules.contest}`)]}),/* @__PURE__ */ (0,F.jsx)(jn,{state:e.state,contest:D,disabled:b,run:e.run},`analysis ${D.id}`)]}))}),ne.length===0||e.busy===`batch`?null:/* @__PURE__ */ (0,F.jsx)(Vr,{picked:ne,disabled:b,run:e.run,onClear:()=>y.set([])},ne.map(e=>e.id).join())]})}function Wr(e){return[e.skill,e.mcp,...e.panel===void 0?[]:[e.panel]]}function Gr(e){return e.native!==void 0||Wr(e).some(e=>e.state===`current`||e.state===`outdated`)}function Kr(e){return e.state===`current`?`已安装`:e.state===`outdated`?e.version===void 0?`可更新`:`可更新（v${e.version}）`:e.state===`foreign`?`同名内容来源不明`:e.state===`unreadable`?`配置无法解析`:`未安装`}function qr(e){return e.native!==void 0||Wr(e).every(e=>e.state===`current`)?`ok`:Wr(e).every(e=>e.state===`absent`)?`off`:`warn`}function Jr(e){let t=Wr(e).map(e=>e.state);return t.includes(`foreign`)||t.includes(`unreadable`)?`需要处理`:t.includes(`outdated`)?`可更新`:qr(e)===`ok`?`已接入`:Gr(e)?`部分接入`:`未接入`}let Yr=`local-tools`;function Xr(e){let[t,n]=(0,l.useState)(`user`),[r,i]=(0,l.useState)(Yr),[a,o]=(0,l.useState)(null),s=e.busy!==null,c=e.state.environments.filter(e=>e.scope===t),u=e.state.environments.some(e=>e.scope===`project`);(0,l.useEffect)(()=>{if(a===null)return;let e=setTimeout(()=>o(null),5e3);return()=>clearTimeout(e)},[a]);let d=n=>{a===n.agent?(o(null),e.run(`env:${n.agent}`,`卸载 ${n.label}`,{kind:`env-uninstall`,agent:n.agent,scope:t})):o(n.agent)},f=r===Yr?void 0:c.find(e=>e.agent===r)??c[0],p=f===void 0?[]:Wr(f),m=p.some(e=>e.state===`current`||e.state===`outdated`),h=p.filter(e=>e.state===`foreign`||e.state===`unreadable`),g=p.every(e=>e.state===`current`);return/* @__PURE__ */ (0,F.jsx)(mt,{label:`环境列表`,items:[{key:Yr,title:`本机编译环境`,meta:`体检`},...c.map(e=>({key:e.agent,title:e.label,meta:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:qr(e)}),Jr(e)]})}))],selected:f?.agent??Yr,onSelect:e=>{i(e),o(null)},top:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-list-top`,children:/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,"aria-label":`安装范围`,value:t,disabled:s,onChange:e=>{n(e.target.value===`project`?`project`:`user`),o(null)},children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:`user`,children:`当前用户的所有项目`}),u?/* @__PURE__ */ (0,F.jsx)(`option`,{value:`project`,children:`仅当前工作台目录`}):null]})}),children:f===void 0?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(gt,{title:`本机编译环境`,children:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:s,onClick:()=>void e.run(`doctor`,`环境体检`,{kind:`doctor`}),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`开始体检`]})}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-text`,children:`实际运行一次 Python、g++、静态编译、testlib 与 XeLaTeX，不能用的给出修复方法。不会安装任何东西。`})]}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:f.label,note:Jr(f),children:[f.native!==void 0||g?null:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:s||h.length>0,onClick:()=>void e.run(`env:${f.agent}`,`接入 ${f.label}`,{kind:`env-install`,agent:f.agent,scope:t}),children:[/* @__PURE__ */ (0,F.jsx)(Ze,{size:13}),p.some(e=>e.state===`outdated`)?`更新`:`接入`]}),m?/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:a===f.agent?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:s,onClick:()=>d(f),children:[/* @__PURE__ */ (0,F.jsx)(Xe,{size:13}),a===f.agent?`确认卸载`:`卸载`]}):null]}),f.native===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-text`,children:[`已通过插件或扩展安装 v`,f.native]}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv is-roomy`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`技能`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[Kr(f.skill),/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-path`,children:f.skill.path})]}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`MCP 服务`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[Kr(f.mcp),/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-path`,children:f.mcp.path})]}),f.panel===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`内置面板`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[Kr(f.panel),/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-path`,children:f.panel.path})]})]})]}),h.length===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-warn`,children:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[h.map(e=>e.path).join(`、`),` 不是由本系统写入或无法解析，请手工处理后刷新。`]})}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`技能提供出题流程，MCP 提供可直接调用的工具。安装后需要重新打开 agent 会话。`})]})})}let Zr=/* @__PURE__ */ new Map;function Qr(e,t,n){let{path:r}=e,[i,a]=(0,l.useState)(null);return(0,l.useEffect)(()=>{if(n)return;let e=!1;return le(r).then(t=>{let n=t.ok?t.value:[];Zr.set(r,n),e||a({path:r,checks:n})}),()=>{e=!0}},[r,t,n]),i?.path===r?i.checks:Zr.get(r)??[]}function $r(e){return new Date(e).toLocaleString(`zh-CN`,{hour12:!1})}function ei(e){let t=e.check?.changed??[];if(t.length===0)return null;let n=`${t.slice(0,3).join(`、`)}${t.length>3?` 等 ${t.length} 个文件`:``}`;return/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`结果已过期，之后改动过 `,n,`，建议`,e.action??`重跑`,`。`]})}function ti(e){let t=e.checks.find(t=>t.kind===e.kind);return t===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:t.ok?`aho-hint`:`aho-hint aho-warn`,children:[`上次结果：`,t.message,`（`,$r(t.finishedAt),`）`]}),/* @__PURE__ */ (0,F.jsx)(ei,{check:t})]})}let ni={new:`新增`,modified:`修改`,deleted:`删除`};function ri(e,t){let[n,r]=(0,l.useState)(null);return(0,l.useEffect)(()=>{if(t||e===null)return;let n=!1;return ge().then(e=>{n||r(e.ok?e.value:{status:`unavailable`,reason:e.error,problems:[]})}),()=>{n=!0}},[e,t]),n}function ii(e,t){return e?.problems.find(e=>e.name===t)?.changed??0}function ai(e){let{git:t}=e;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`用 git 保存版本`}),t===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取…`}):t.status===`unavailable`?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:t.reason}):/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`保存后可以查看每次改了什么，也能退回旧版本。会在工作台目录创建 git 仓库，只保存在本机。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:e.disabled,onClick:()=>void e.run(`git-init`,`开始记录版本`,{kind:`git-init`}),children:[/* @__PURE__ */ (0,F.jsx)(dt,{size:13}),`开始记录版本`]})]})]})}function oi(e){let{result:t}=e;return t===void 0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取…`}):t.ok?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre`,children:t.value.text===``?`没有文字改动`:t.value.text}),t.value.truncated?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`内容过长，只显示开头部分。`}):null]}):/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:t.error})}function si(e){let[t,n]=(0,l.useState)(void 0);return/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-diff`,onToggle:t=>{t.currentTarget.open?N(e.dir,e.version).then(n):n(void 0)},children:[/* @__PURE__ */ (0,F.jsx)(`summary`,{children:e.label}),/* @__PURE__ */ (0,F.jsx)(oi,{result:t})]})}function ci(e){return/* @__PURE__ */ (0,F.jsxs)(`ul`,{className:`aho-changes`,children:[e.files.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`忽略`}),/* @__PURE__ */ (0,F.jsx)(`code`,{children:e})]},e)),e.total>e.files.length?/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[`另有 `,e.total-e.files.length,` 个文件`]}):null]})}function li(e){let{git:t,problem:n,active:r}=e,[i,a]=(0,l.useState)(``),[o,s]=(0,l.useState)(!1),[c,u]=(0,l.useState)(0),[d,f]=(0,l.useState)(null),[p,m]=(0,l.useState)(null),h=t?.status===`ready`;(0,l.useEffect)(()=>{if(!r||!h)return;let e=!1;return _e(n.path).then(t=>{e||f(t)}),()=>{e=!0}},[r,h,n.path,t]);let g=t?.problems.find(e=>e.name===n.name);if(t===null||!h||g===void 0)return/* @__PURE__ */ (0,F.jsx)(ai,{git:t,disabled:e.disabled,run:e.run});let _=e.disabled||t.blocked!==void 0,v=o?g.ignored:0,y=()=>{v>c?u(v):(u(0),e.run(`git-save:${n.path}`,`保存版本 ${n.name}`,{kind:`git-save`,dir:n.path,data:o,ignored:v,...i.trim()===``?{}:{message:i.trim()}}).then(e=>{e&&(a(``),s(!1))}))},b=t=>{p===t.id?(m(null),e.run(`git-restore:${n.path}`,`退回 ${n.name}`,{kind:`git-restore`,dir:n.path,version:t.id})):m(t.id)};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`未保存的改动`}),t.blocked===void 0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:t.blocked}),g.changed===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`当前内容已保存。`}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`ul`,{className:`aho-changes`,children:[g.files.slice(0,12).map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`is-${e.state}`,children:ni[e.state]}),/* @__PURE__ */ (0,F.jsx)(`code`,{children:e.path})]},e.path)),g.changed>12?/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[`另有 `,g.changed-12,` 个文件`]}):null]}),g.saved?/* @__PURE__ */ (0,F.jsx)(si,{dir:n.path,label:`查看改动`},JSON.stringify(g.files)):null]}),g.data===`unsaved`?/* @__PURE__ */ (0,F.jsx)(`p`,{className:g.generator?`aho-hint`:`aho-hint aho-warn`,children:g.generator?`有测试数据没有保存，需要时用「重造数据」生成。手工编写的输入请放在 generator/manual/。`:`这道题没有生成器，又有测试数据没有保存，丢失后无法重造。请勾选「包含测试数据」，或另外备份 data/。`}):null,v===0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[`以下 `,v,` 个文件被 .gitignore 忽略，保存后会随推送上传到远程仓库：`]}),/* @__PURE__ */ (0,F.jsx)(ci,{files:g.ignoredFiles,total:g.ignored})]}),g.changed===0&&g.data!==`unsaved`?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`版本说明`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:i,maxLength:200,onChange:e=>a(e.target.value),placeholder:`更新 ${n.name.split(`/`).at(-1)}`})]}),g.data===`unsaved`?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,title:`把 data/ 中还没有保存的文件加入这个版本`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:o,onChange:e=>{s(e.target.checked),u(0)}}),`包含测试数据`]}):null,/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:c>0&&v>0?`aho-btn danger is-confirm`:`aho-btn primary`,disabled:_||g.changed===0&&!o,onClick:y,children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),c>0&&v>0?`确认提交 ${v} 个被忽略的文件？`:`保存版本`]})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`历史版本`}),d===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取…`}):d.ok?d.value.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`还没有保存过这道题。`}):/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:d.value.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{title:e.message,children:e.message}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[$r(e.at),`，`,e.author,`，`,e.short]}),t===0&&g.changed===0?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint is-end`,children:`当前`}):/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:p===e.id?`aho-btn small danger is-confirm`:`aho-btn small`,title:`先自动保存当前内容，再退回到这个版本`,disabled:_,onClick:()=>b(e),children:p===e.id?`确认退回？`:`退回`}),/* @__PURE__ */ (0,F.jsx)(si,{dir:n.path,version:e.id,label:`这个版本改了什么`})]},e.id))}):/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:d.error})]})]})}function ui(e){switch(e.plan.visibility){case`public`:return/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:`这个仓库是公开的，推送后任何人都能看到题面、标程与数据。没有公开的题目不要推送。`});case`unknown`:return/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:`无法确认这个仓库是否公开。请先在网页上确认它是私有的。`});case`local`:return/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`远程仓库是本机上的目录。`});case`private`:return/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`这个仓库没有公开，不登录无法访问。`})}}function di(e){let{git:t,disabled:n,run:r}=e,[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(!1),[c,u]=(0,l.useState)(!1),{remote:d,outgoing:f=0}=t;if((0,l.useEffect)(()=>a(null),[f,d?.url,t.branch]),d===void 0)return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`推送到远程仓库`}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`还没有配置远程仓库。先建一个`,/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`私有`}),`仓库，再在工作台目录运行：`]}),/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre`,children:`git remote add origin <仓库地址>`})]});let p=i!==null&&(i.visibility===`public`||i.visibility===`unknown`);return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`推送到远程仓库`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[f===0?`没有需要推送的版本。`:`有 ${f} 个版本还没有推送。`,`推送使用本机 git 的登录，工作台不保存账号和令牌。`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n||f===0,onClick:()=>{a(null),s(!1),u(!1),r(`git-push`,`核对推送内容`,{kind:`git-push`},e=>{e.push!==void 0&&a(e.push)})},children:[/* @__PURE__ */ (0,F.jsx)(We,{size:13}),`核对推送内容`]})]}),i===null?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`推送到`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:i.urls.map(e=>/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:e},e))}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`分支`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:i.branch===i.target?i.branch:`${i.branch} 到远程的 ${i.target}`}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`内容`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[i.versions,` 个版本，涉及 `,i.files,` 个文件`]})]}),/* @__PURE__ */ (0,F.jsx)(ui,{plan:i}),i.ignored===0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-form-error`,children:[`其中 `,i.ignored,` 个文件被 .gitignore 忽略，可能是误提交的测试数据。推送后很难从远程彻底删除；不该提交时，请先让 agent 把它们从还没推送的版本中去掉。`]}),/* @__PURE__ */ (0,F.jsx)(ci,{files:i.ignoredFiles,total:i.ignored})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-actions`,children:[p?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:o,onChange:e=>s(e.target.checked)}),i.visibility===`public`?`这些题目可以公开`:`我已确认仓库不公开`]}):null,i.ignored===0?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:c,onChange:e=>u(e.target.checked)}),`确实要推送这些文件`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:i.visibility===`public`?`aho-btn danger`:`aho-btn primary`,disabled:n||p&&!o||i.ignored>0&&!c,onClick:()=>void r(`git-push`,`推送到 ${i.remote}`,{kind:`git-push`,accept:i.visibility,ignored:i.ignored}),children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),`确认推送`]})]})]})]})}function fi(e){let{git:t,run:n}=e;if(t===null||t.status!==`ready`)return/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-stack`,children:/* @__PURE__ */ (0,F.jsx)(ai,{git:t,disabled:e.disabled,run:n})});let r=t.problems.filter(e=>e.changed>0),i=t.problems.filter(e=>e.data===`unsaved`&&!e.generator),a=e.disabled||t.blocked!==void 0;return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`仓库`}),t.blocked===void 0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:t.blocked}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`位置`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:t.top})}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`分支`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:t.branch??`无`}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`远程仓库`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:t.remote===void 0?`没有配置，版本只保存在本机`:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:t.remote.url})})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`未保存的改动`}),r.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`所有题目都已保存。`}):/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows is-long`,children:r.map(t=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.name}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:t.saved?`${t.changed} 个文件有改动`:`还没有保存过，${t.changed} 个文件`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>e.onOpenProblem(t.name),children:`查看`})]},t.name))}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-actions`,children:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:a,onClick:()=>void n(`git-save`,`保存全部题目`,{kind:`git-save`}),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`全部保存为一个版本`]})})]}),i.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint aho-warn`,children:[i.slice(0,5).map(e=>e.name).join(`、`),i.length>5?` 等 ${i.length} 道题`:``,`没有生成器，又有测试数据没有保存。请在题目的「版本」中勾选「包含测试数据」，或另外备份。`]})]}),/* @__PURE__ */ (0,F.jsx)(di,{git:t,disabled:a,run:n})]})}function pi(e){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack aho-columns`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`这个面板能做什么`}),/* @__PURE__ */ (0,F.jsxs)(`ul`,{className:`aho-list`,children:[/* @__PURE__ */ (0,F.jsx)(`li`,{children:`检查题目包结构：题面、题解、std、数据、spec.json 是否齐全`}),/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[`构建 `,Object.values(d).join(`、`),` 的题目包`]}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`本地评测 std 代码，查看命令输出、退出码与耗时`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`一键验题：运行标程、暴力与全部错解，查看每份解法在哪些测试点上没有通过`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`校验测试数据的格式与范围，用随机小数据对拍并保存反例`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`原题查重前检查文字是否脱敏，由你确认后自己提交；体检本机的编译环境`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`用 git 保存题目的版本，查看改动、退回旧版本并推送到远程仓库`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`用模板预设决定新题与比赛的计分、模板、封面和说明，管理知识点与难度等级`}),/* @__PURE__ */ (0,F.jsx)(`li`,{children:`管理 OJ 连接与比赛方案，检查登录并发布题目，在 Hydro 与 HOJ 上创建比赛`})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`推荐工作流`}),/* @__PURE__ */ (0,F.jsxs)(`ol`,{className:`aho-steps`,children:[/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`编写`}),`：补齐题面、标程、样例与题解，可以发送给 agent，或复制提示词`]}),/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`数据`}),`：生成并校验测试数据，与暴力对拍`]}),/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`验题`}),`：运行全部解法，确认数据强度与时限`]}),/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`发布`}),`：先预演核对，再确认发布，会自动打包；其他 OJ 导出题目包后自己上传`]}),/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`更新`}),`：发布之后又有改动时，核对线上题目的差异再更新`]})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`安全边界`}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-text`,children:`面板只向宿主发送结构化参数，由宿主在工作台根目录内执行固定工具链； 密码只用来登录，不写入工作台的文件；登录状态由凭据服务保存或只留在内存中。 发布前必须预演，题目默认对选手隐藏。`})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`技能`}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-text`,children:[`在对话中提及技能名 `,/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:`algohone`}),`， Agent 会按出题流程执行。在「环境」页可以把技能与 MCP 服务接入各个 agent。`]}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`根目录`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:e.state.root===``?`（未配置）`:e.state.root})}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`插件版本`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[`v`,e.state.version]})]})]})]})}function mi(e){return{title:e.update===!0?`更新 ${e.target} 上的 ${e.problem}`:`发布 ${e.problem} 到 ${e.target}`,tone:e.status===`failed`?`error`:e.status,message:e.message,...e.contest===void 0?{problem:e.problem}:{},...e.command===void 0?{}:{command:e.command},...e.status===`running`?{progress:{step:e.step,steps:e.steps}}:{}}}function hi(e){let[t,n]=(0,l.useState)(e.startExpanded),r=(0,l.useRef)(null),i=(0,l.useRef)(e.log);(0,l.useEffect)(()=>{(e.log!==i.current||e.log.tone===`running`)&&r.current?.scrollIntoView({block:`nearest`})},[e.log]);let a=e.log.tone===`ok`?`aho-log-tone is-ok`:e.log.tone===`error`?`aho-log-tone is-error`:`aho-log-tone is-running`,o=e.log.tone===`ok`?`完成`:e.log.tone===`error`?`失败`:`进行中`,s=e.log.command,c=s?.stdout??``,u=s?.stderr??``;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-log`,"aria-live":`polite`,ref:r,children:[/* @__PURE__ */ (0,F.jsxs)(`header`,{className:`aho-log-head`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-log-title`,children:[/* @__PURE__ */ (0,F.jsx)($e,{size:13}),e.log.title]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:a,children:o}),s===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-log-meta`,children:[`退出码 `,s.exitCode,` · `,s.durationMs,` ms`]}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-log-actions`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>n(e=>!e),children:t?`收起`:`展开`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn icon`,"aria-label":`关闭日志`,onClick:e.onDismiss,children:/* @__PURE__ */ (0,F.jsx)(Qe,{size:12})})]})]}),t?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-log-body`,children:[e.log.message===void 0||e.log.message===``?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-log-msg`,children:e.log.message}),e.log.tone===`running`?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-running`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-spinner`}),e.log.progress===void 0?`执行中…`:/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-progress`,role:`progressbar`,"aria-label":`发布进度`,"aria-valuemin":0,"aria-valuemax":e.log.progress.steps,"aria-valuenow":e.log.progress.step,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-progress-bar`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{style:{width:`${e.log.progress.step/e.log.progress.steps*100}%`}})}),`第 `,e.log.progress.step,` 步，共 `,e.log.progress.steps,` 步`]})]}):null,s===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[s.argv.length===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-log-argv`,children:/* @__PURE__ */ (0,F.jsx)(`code`,{children:s.argv.join(` `)})}),c.trim()===``?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-log-label`,children:`stdout`}),/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre`,children:c})]}),u.trim()===``?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-log-label is-error`,children:`stderr`}),/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre is-error`,children:u})]}),c.trim()===``&&u.trim()===``?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-log-msg`,children:`（没有命令输出）`}):null]})]}):null]})}let gi={syncoj:`管理员`,domjudge:`有 admin 角色的账号`,qduoj:`能管理题目的管理员`,uoj:`超级管理员`};function _i(e,t){let n=1;for(;t.some(t=>t.id===`${e}-${n}`);)n+=1;return`${e}-${n}`}function vi({id:e,kind:t,mode:n},r){let i=we(t,n),a=i;for(let t=2;r.some(t=>t.id!==e&&t.credentialEnv===a);t+=1)a=`${i}_${t}`;return a}function yi(e,t){if(e?.configured!==!0)return`尚未登录`;let n=e.source===`memory`?`，关闭面板后需要重新登录`:``;return e.signedIn===!0?`已登录${n}`:e.source===`env`?`使用环境变量 ${t}`:`已保存密码${n}`}let bi={id:``,kind:`hydro`,name:``,base:``,mode:`password`,user:``,credentialEnv:``,secret:``};function xi(e){let t=e.state.oj?.profiles??[],[n,r]=(0,l.useState)(e.startNew?bi:null),[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(!1),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)(null),[m,h]=(0,l.useState)(null),g=e.busy!==null;(0,l.useEffect)(()=>{if(d===null)return;let e=setTimeout(()=>f(null),5e3);return()=>clearTimeout(e)},[d]);let _=()=>{r(bi),s(!1),u(null),f(null)},v=e=>{r({id:e.id,kind:e.kind,name:e.name,base:e.base,mode:e.user===``?`token`:`password`,user:e.user,credentialEnv:e.credentialEnv,secret:``}),s(!0),u(null),f(null)},y=()=>{if(n===null)return;let i=n.id.trim()||_i(n.kind,t),c=n.base.trim(),l=n.name.trim()||c.replace(/^https?:\/\//i,``).replace(/\/.*$/,``)||i;if(/\s/.test(i)){u(`连接 id 不能包含空白字符`);return}if(c===``){u(`请填写实例地址（base）`);return}if(!/^https?:\/\//i.test(c)){u(`实例地址需以 http:// 或 https:// 开头`);return}if(n.mode===`password`&&n.user.trim()===``){u(`请填写用户名，或改用「${Te}」`);return}let d={id:i,kind:n.kind,name:l,base:c,user:n.mode===`password`?n.user.trim():``,credentialEnv:n.credentialEnv.trim()||vi(n,t)},{mode:f,secret:p}=n;u(null),e.run(`oj-save:${i}`,`保存 OJ 连接 ${l}`,{kind:`oj-save`,profile:d}).then(async t=>{if(!t)return;r(null),s(!1),a(i);let n=p.trim()===``||await Oe(e.run,d,f,p);h(n?null:i),n&&!o&&e.onConnected()})},b=t.find(e=>e.id===i)??t.find(t=>t.id===e.state.oj.activeProfileId)??t[0],x=b!==void 0&&b.id===e.state.oj.activeProfileId,S=b===void 0?void 0:e.state.credentials[b.id],C=n===null?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-form`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:o?`编辑连接 ${n.id}`:`新增 OJ 连接`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`OJ 类型`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:n.kind,onChange:e=>r({...n,kind:e.target.value,credentialEnv:``,secret:``}),children:Object.entries(p).map(([e,t])=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:t},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`网址`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:n.base,onChange:e=>r({...n,base:e.target.value}),placeholder:n.kind===`syncoj`?`http://192.168.1.10:8000`:`https://${n.kind}.example.com`}),n.kind===`hydro`?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`非默认域写成 https://hydro.example.com/d/域名`}):null]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`显示名称`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:n.name,onChange:e=>r({...n,name:e.target.value}),placeholder:`留空则使用网址`})]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-sign-in`,children:[/* @__PURE__ */ (0,F.jsx)(Ee,{value:n.mode,onChange:e=>r({...n,mode:e,credentialEnv:``,secret:``})}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[n.mode===`token`?null:/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`用户名`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,autoComplete:`off`,value:n.user,onChange:e=>r({...n,user:e.target.value}),placeholder:gi[n.kind]})]}),/* @__PURE__ */ (0,F.jsx)(De,{mode:n.mode,value:n.secret,onChange:e=>r({...n,secret:e}),placeholder:o?`留空则不重新登录`:`可以留空，之后再登录`})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[Ce(n.kind,n.mode),e.state.host===`dsh`&&(n.kind!==`domjudge`||n.mode===`token`)?`登录状态由 DeepSeek Harness 的凭据服务保存。`:`登录状态只留在内存中，关闭面板后需要重新登录。`]})]}),/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-notes`,children:[/* @__PURE__ */ (0,F.jsx)(`summary`,{children:`高级设置`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`连接 id`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:n.id,disabled:o,onChange:e=>r({...n,id:e.target.value}),placeholder:_i(n.kind,t)}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:o?`保存后不能修改`:`只在本机使用，不能包含空格`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`凭据名`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:n.credentialEnv,onChange:e=>r({...n,credentialEnv:e.target.value}),placeholder:vi(n,t)}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`没有在上面登录时，使用同名的环境变量`})]})]})]}),c===null?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-error`,children:c}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-actions`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>r(null),children:`取消`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:g,onClick:y,children:n.secret.trim()===``?o?`保存修改`:`保存连接`:`保存并登录`})]})]});return b===void 0&&C===null?/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-page`,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-placeholder`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:`还没有 OJ 连接`}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:`新增 Hydro、HOJ、SyncOJ、DOMjudge、QDUOJ 或 UOJ 连接后，就可以在「题目」页直接发布。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,onClick:_,disabled:g,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新增连接`]})]})}):/* @__PURE__ */ (0,F.jsx)(mt,{label:`OJ 连接列表`,items:t.map(t=>({key:t.id,title:t.name,meta:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:e.state.credentials[t.id]?.configured===!0?`ok`:`warn`}),p[t.kind]]}),extra:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-item-note`,children:t.base.replace(/^https?:\/\//i,``)})})),selected:n!==null&&!o?void 0:b?.id,onSelect:e=>{a(e),r(null),h(null),f(null)},forceOpen:n!==null,onBack:()=>r(null),top:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-list-top`,children:/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:_,disabled:g,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新增连接`]})}),empty:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-list-empty`,children:`保存后显示在这里`}),children:C??(b===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:b.name,note:`${p[b.kind]}${x?`，默认连接`:``}`,children:[x?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:g,onClick:()=>void e.run(`oj-active:${b.id}`,`设为默认连接 ${b.name}`,{kind:`oj-set-active`,id:b.id}),children:`设为默认`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:g,onClick:()=>v(b),children:`编辑`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:d===b.id?`aho-btn danger is-confirm`:`aho-btn danger`,disabled:g,onClick:()=>{d===b.id?(f(null),e.run(`oj-delete:${b.id}`,`删除连接 ${b.name}`,{kind:`oj-delete`,id:b.id})):f(b.id)},children:[/* @__PURE__ */ (0,F.jsx)(Xe,{size:13}),d===b.id?`确认删除？`:`删除`]})]}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv is-roomy`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`地址`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:b.base}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`用户名`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:b.user===``?`不需要，使用粘贴的登录信息`:b.user}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`登录`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{className:S?.configured===!0?`aho-ok`:`aho-warn`,children:yi(S,b.credentialEnv)}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`连接 id`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:b.id})})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:g||S?.configured!==!0,onClick:()=>void e.run(`oj-login:${b.id}`,`登录检查 ${b.name}`,{kind:`oj-login`,id:b.id}),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`登录检查`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:g,onClick:()=>void e.run(`oj-test:${b.id}`,`连接测试 ${b.name}`,{kind:`oj-test`,id:b.id}),children:[/* @__PURE__ */ (0,F.jsx)(Ze,{size:13}),`连接测试`]}),S?.configured===!0?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:g,onClick:()=>{h(e=>e===b.id?null:b.id)},children:`重新登录`}):null]}),S?.configured===!0?m===b.id?/* @__PURE__ */ (0,F.jsxs)(ke,{profile:b,disabled:g,run:e.run,onSaved:()=>h(null),children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,disabled:g,onClick:()=>{h(null),e.run(`oj-credential:${b.id}`,`清除 ${b.name} 的登录状态`,{kind:`oj-credential-clear`,id:b.id})},children:`清除登录状态`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>h(null),children:`取消`})]},b.id):null:/* @__PURE__ */ (0,F.jsx)(ke,{profile:b,disabled:g,run:e.run},b.id),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`没有在面板中登录时，使用环境变量 `,/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:b.credentialEnv}),`。`,e.state.host===`dsh`?`面板中的登录状态由 DeepSeek Harness 的凭据服务保存。`:`面板中的登录状态只留在内存中，关闭面板后需要重新登录。`]})]}))})}function Si(e){let t=e=>(e??``).replace(/[\\/]+$/,``);try{return Object.values({}).filter(n=>t(n.cwd)===t(e)).sort((e,t)=>Number(new Date(t.updatedAt??0))-Number(new Date(e.updatedAt??0))).slice(0,20).map(({id:e,displayTitle:t})=>({id:e,title:t?.trim()||`未命名`}))}catch(e){return console.error(`[algohone] 读取对话列表失败`,e),[]}}async function Ci(e,t){throw Error(`对话服务不可用`)}let wi=(0,l.createContext)(null);async function Ti(e){return await Promise.resolve(navigator.clipboard?.writeText(e).then(()=>!0)).catch(()=>!1)===!0}function Ei(e,t){return[...Si(e).map(e=>({key:`conversation:${e.id}`,label:`对话「${e.title}」`,conversation:e})),...t.listeners.map(e=>({key:`agent:${e}`,label:e,agent:e}))]}function Di(e){let{state:t,onFinished:n}=e,[r,i]=(0,l.useState)({confirm:!0,listeners:[],items:[]}),[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)(null),u=t?.root??``,d=t?.host??`standalone`,f=(0,l.useRef)(/* @__PURE__ */ new Set),p=(0,l.useCallback)(e=>{e.items.some(e=>(e.status===`done`||e.status===`failed`)&&f.current.has(e.id))&&n(),f.current=new Set(e.items.filter(e=>e.status===`waiting`||e.status===`running`).map(e=>e.id)),i(t=>JSON.stringify(t)===JSON.stringify(e)?t:e)},[n]),m=t?.inbox;(0,l.useEffect)(()=>{m!==void 0&&p(m)},[m,p]);let h=a!==null||r.items.some(e=>e.status===`waiting`||e.status===`running`),g=t!==null;(0,l.useEffect)(()=>{if(!g)return;let e=!0,t=async()=>{if(document.visibilityState!==`visible`)return;let t=await de();e&&t.ok&&p(t.value)};h&&t();let n=setInterval(()=>void t(),h?2e3:1e4);return()=>{e=!1,clearInterval(n)}},[g,h,p]);let _=(0,l.useCallback)(async e=>{let t=await ve(e);t.ok&&t.value.inbox!==void 0&&p(t.value.inbox),c(t.ok?t.value.ok?null:t.value.message:t.error)},[p]),v=(0,l.useCallback)(async(e,t)=>{if(t===void 0||`agent`in t)return _({kind:`inbox-send`,...e,...t===void 0?{}:{to:t.agent}});let n=await ve({kind:`inbox-send`,...e,to:`DeepSeek Harness`,direct:!0}),r=n.ok?n.value:void 0;if(r?.delivery===void 0||r.id===void 0)return c(n.ok?n.value.message:n.error);r.inbox!==void 0&&p(r.inbox),c(null);try{await Ci(t.conversation.id,r.delivery)}catch(e){await _({kind:`inbox-remove`,id:r.id}),c(`没有送进${t.label}：${wt(e)}`)}},[p,_]),{confirm:y}=r,b=(0,l.useCallback)(e=>{if(y){o(e);return}let t=Ei(u,r);v(e,t.find(e=>`conversation`in e))},[y,r,u,v]),x=(0,l.useMemo)(()=>({host:d,root:u,inbox:r,error:s,send:b,change:_}),[d,u,r,s,b,_]);return/* @__PURE__ */ (0,F.jsxs)(wi.Provider,{value:x,children:[e.children,a===null?null:/* @__PURE__ */ (0,F.jsx)(Ai,{instruction:a,targets:Ei(u,r),onClose:()=>o(null),onSend:(e,t)=>{o(null),(t?_({kind:`inbox-confirm`,confirm:!1}):Promise.resolve()).then(()=>v(a,e))}})]})}function Oi(){let e=(0,l.useContext)(wi);if(e===null)throw Error(`SendProvider is missing`);return e}function ki(){let{host:e,root:t}=Oi();return Si(t).length>0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`指令会直接送进这个目录的对话，发送时可以选择。`}):e===`dsh`?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`没有在这个目录中打开的对话。先为工作台目录新建一个对话，就可以直接送进去；现在发送的指令会等其他 agent 来取。`}):/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`还没有 agent 在接收。在它的对话里说一次「`,`开始接收算砚的指令`,`」就会开始；也可以先发送，指令会等它来取。`]})}function Ai(e){let{instruction:t,targets:n}=e,r=(0,l.useRef)(null),[i,a]=(0,l.useState)(null),[o,s]=(0,l.useState)(!1),[c,u]=(0,l.useState)(null);(0,l.useEffect)(()=>{r.current?.showModal()},[]);let d=n.find(e=>e.key===i)??n[0];return/* @__PURE__ */ (0,F.jsxs)(`dialog`,{ref:r,className:`aho-dialog`,"aria-labelledby":`aho-send-title`,onClose:e.onClose,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{id:`aho-send-title`,children:`发送给 agent`}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:t.label}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-instruction`,tabIndex:0,role:`group`,"aria-label":`指令全文`,children:t.text}),d===void 0?/* @__PURE__ */ (0,F.jsx)(ki,{}):n.length===1?/* @__PURE__ */ (0,F.jsxs)(`p`,{children:[`接收者：`,d.label]}):/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`接收者`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:d.key,onChange:e=>a(e.target.value),children:n.map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e.key,children:e.label},e.key))})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`回复和权限确认都在 agent 的对话里，面板只显示状态。`}),c===!1?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-warn`,role:`status`,children:`浏览器不允许自动复制，请选中上面的文字复制。`}):null,/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:o,onChange:e=>s(e.target.checked)}),`以后跳过确认，直接发送`]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-actions`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>r.current?.close(),children:`取消`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>void Ti(t.text).then(u),children:[/* @__PURE__ */ (0,F.jsx)($e,{size:13}),c===!0?`已复制`:`只复制`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,autoFocus:!0,onClick:()=>e.onSend(d,o),children:[/* @__PURE__ */ (0,F.jsx)(st,{size:13}),`发送`]})]})]})}function ji(e){let{label:t,text:n,about:r,disabled:i}=e,{send:a}=Oi(),[o,s]=(0,l.useState)(null),c=o?.text===n?o:null;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-send`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:e.primary===!0?`aho-btn primary`:`aho-btn`,title:n,disabled:i,onClick:()=>a({label:t,text:n,...r===void 0?{}:{about:r}}),children:[/* @__PURE__ */ (0,F.jsx)(st,{size:13}),e.action??`发送给 agent`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,title:n,disabled:i,onClick:()=>void Ti(n).then(e=>s({text:n,ok:e})),children:[/* @__PURE__ */ (0,F.jsx)($e,{size:13}),c?.ok===!0?`已复制，粘贴给 agent`:`复制提示词`]})]}),c?.ok===!1?/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-prompt`,role:`status`,children:[`浏览器不允许自动复制，请手动复制：`,n]}):null]})}let Mi={waiting:`off`,running:`warn`,done:`ok`,failed:`warn`};function Ni({status:e,agent:t}){if(e===`waiting`)return t===void 0?`待取走`:`等 ${t} 取走`;let n=t??`agent`;return e===`running`?`${n} 进行中`:e===`done`?`${n} 已完成`:`${n} 没有完成`}function Pi(e){let{item:t}=e,{change:n,send:r}=Oi();return/* @__PURE__ */ (0,F.jsxs)(`li`,{className:`aho-inbox-item`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:Mi[t.status]}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:t.text,children:t.label}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,role:`status`,children:[Ni(t),`，`,Tt(t.finishedAt??t.sentAt)]}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-inbox-actions`,children:[t.status===`failed`||t.status===`running`?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,onClick:()=>r({label:t.label,text:t.text,...t.about===void 0?{}:{about:t.about}}),children:`再次发送`}):null,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,title:t.status===`running`?`只移除这里的记录，不会让 agent 停下`:void 0,onClick:()=>void n({kind:`inbox-remove`,id:t.id}),children:t.status===`waiting`?`撤回`:`移除`})]})]}),t.summary===void 0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-inbox-summary`,children:t.summary})]})}function Fi(e){let{root:t,inbox:n,error:r}=Oi(),i=n.items.find(t=>t.about===e.name);return i===void 0&&r===null?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-inbox`,children:[r===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,role:`alert`,children:r}),i===void 0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{children:/* @__PURE__ */ (0,F.jsx)(Pi,{item:i})}),i?.status===`waiting`&&i.agent===void 0&&n.listeners.length===0&&Si(t).length===0?/* @__PURE__ */ (0,F.jsx)(ki,{}):null]})}function Ii(){let{inbox:e,error:t,change:n}=Oi();return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`发给 agent 的指令`}),t===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,role:`alert`,children:t}),e.listeners.length>0?/* @__PURE__ */ (0,F.jsxs)(`p`,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:`ok`}),` `,e.listeners.join(`、`),` 正在接收`]}):/* @__PURE__ */ (0,F.jsx)(ki,{}),e.items.length===0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-inbox`,children:e.items.slice(0,5).map(e=>/* @__PURE__ */ (0,F.jsx)(Pi,{item:e},e.id))}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:e.confirm,onChange:e=>void n({kind:`inbox-confirm`,confirm:e.target.checked})}),`发送前显示全文并确认`]})]})}let Li=[`update`,`publish`,`verify`,`write`,`done`];function Ri(e){let{state:t}=e,n=t.problems??[],r=t.oj?.profiles??[],i=new Map(n.map(e=>[e.name,Ne(e,r)])),a=(...e)=>n.filter(t=>e.includes(i.get(t.name))).length,o=[[`道在制作`,a(`write`,`verify`)],[`道可以发布`,a(`publish`)],[`道有改动未更新到 OJ`,a(`update`)],[`道已发布`,a(`done`)]].filter(([,e])=>e>0),s=n.map(e=>Fe(e,r)),c=s.flat(),l=c.filter(e=>e.done).length,u=n.reduce((e,t)=>e+t.badges.caseCount,0),d=e=>Li.indexOf(i.get(e.name))*10+je(e).length,f=n.filter(e=>i.get(e.name)!==`done`).sort((e,t)=>d(e)-d(t)).slice(0,5),p=(s[0]??[]).map((e,t)=>({label:e.label,done:s.filter(e=>e[t]?.done).length})),m=t.environments.filter(e=>e.scope===`user`);return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack`,children:[t.update?.available||t.update?.restart?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-banner`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:t.update.restart?`已更新到 v${t.version}，重新启动后生效。`:`有新版本 v${t.update.latest}。`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>e.onNavigate(`update`),children:`查看更新日志`})]}):null,t.host!==`dsh`||t.skillRegistered?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-banner is-warn`,children:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`skill 尚未注册：Agent 在对话中可能找不到 `,/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:`algohone`}),`。 请确认插件已安装并重启 DSH Web。`]})}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-hero`,children:[/* @__PURE__ */ (0,F.jsx)(vt,{value:l,total:c.length,text:`${c.length===0?0:Math.floor(l/c.length*100)}%`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:n.length===0?`还没有题目`:o.map(([e,t])=>`${t} ${e}`).join(`，`)}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:n.length===0?`在这里新建一道题，或让 agent 出题。`:`共 ${n.length} 道题目，${u} 个测试点`})]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,onClick:()=>n.length===0?e.onCreate():e.onNavigate(`problems`),children:n.length===0?`新建题目`:`查看题目`})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-overview`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack`,children:[f.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`接下来`}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:f.map(t=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{title:t.name,children:Et(t.name).title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:Pe(t,r)}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>e.onOpenProblem(t.name),children:Ae[i.get(t.name)]})]},t.name))})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsxs)(`h2`,{className:`aho-card-title`,children:[`比赛`,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,onClick:()=>e.onNavigate(`contests`),children:`管理`})]}),t.contests.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`还没有比赛方案。可以把若干题目组合起来，一键构建整场。`}):/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:t.contests.map(t=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{title:t.title,children:t.title}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:Dt(t,n)}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,disabled:e.busy!==null,onClick:()=>void e.run(`contest-build:${t.id}`,`构建比赛 ${t.title}`,{kind:`contest-build`,id:t.id}),children:`构建整场`})]},t.id))})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`工作台`}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`根目录`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:t.root===``?`（未配置）`:t.root})}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`版本`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[`v`,t.version]}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`模板预设`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[Ar(t,void 0).name,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,onClick:()=>e.onNavigate(`templates`),children:`管理`})]}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`技能名`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:t.skill})})]})]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack`,children:[/* @__PURE__ */ (0,F.jsx)(Ii,{}),p.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`各阶段完成情况`}),/* @__PURE__ */ (0,F.jsx)(`dl`,{className:`aho-bars`,children:p.map(e=>/* @__PURE__ */ (0,F.jsxs)(`div`,{children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:e.label}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-bar`,children:/* @__PURE__ */ (0,F.jsx)(`span`,{style:{width:`${e.done/n.length*100}%`}})}),/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-bar-value`,children:[e.done,`/`,n.length]})]})]},e.label))})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsxs)(`h2`,{className:`aho-card-title`,children:[`OJ 连接`,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,onClick:()=>e.onNavigate(`oj`),children:`管理`})]}),r.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`还没有 OJ 连接，添加后可以直接发布题目。`}):/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:r.map(e=>{let n=t.credentials[e.id]?.configured===!0;return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:n?`ok`:`warn`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{title:e.name,children:e.name}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint is-end`,children:n?`已登录`:`尚未登录`})]},e.id)})})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsxs)(`h2`,{className:`aho-card-title`,children:[`agent 环境`,/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,onClick:()=>e.onNavigate(`environments`),children:`管理`})]}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-agents`,children:m.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{title:Jr(e),children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:qr(e)}),e.label,/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-sr`,children:Jr(e)})]},e.agent))})]})]})]})]})}function zi(e){let{state:t}=e,n=Ar(t,void 0),[r,i]=(0,l.useState)(``),[a,o]=(0,l.useState)(``),[s,c]=(0,l.useState)(`traditional`),[u,d]=(0,l.useState)(``),[f,p]=(0,l.useState)([]),[m,h]=(0,l.useState)(`1000`),[g,_]=(0,l.useState)(`256`),[v,y]=(0,l.useState)(``),[b,S]=(0,l.useState)(null),{send:C}=Oi(),w=n=>{let i=a.trim().replace(/^(?:\.?\/)+|\/+$/g,``),o=[r.trim()===``&&`请填写题名`,i===``&&`请填写目录`].find(e=>e!==!1);if(o!==void 0){S(o);return}S(null);let c=Le(`${t.root.replace(/[\\/]+$/,``)}/${i}`,r.trim(),v),l;e.run(`problem-create`,`新建题目`,{kind:`problem-create`,dir:i,title:r.trim(),type:s,tags:f,timeMs:Number(m),memoryMb:Number(g),...u===``?{}:{difficulty:Number(u)}},e=>{l=e.id}).then(t=>{t&&l!==void 0&&(e.onCreated(l),n&&C({label:`制作 ${l}`,text:c,about:l}))})},T=e.busy!==null;return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(gt,{title:`新建题目`,note:`按「${n.name}」生成题目目录与初始文件`}),/* @__PURE__ */ (0,F.jsxs)(`form`,{className:`aho-form`,onSubmit:e=>{e.preventDefault(),T||w(!1)},children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`题名`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,autoFocus:!0,maxLength:100,value:r,placeholder:`例如 末班地铁`,onChange:e=>i(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`目录（英文名）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:a,spellCheck:!1,placeholder:`例如 last-metro 或 graph/last-metro`,onChange:e=>o(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`类型`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:s,onChange:e=>c(e.target.value),children:Object.keys(x).map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:x[e]},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`难度`}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:u,onChange:e=>d(e.target.value),children:[/* @__PURE__ */ (0,F.jsx)(`option`,{value:``,children:`以后再定`}),Array.from({length:10},(e,t)=>t+1).map(e=>{let t=n.levels.find(t=>e>=t.min&&e<=t.max);return/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:t===void 0?e:`${e}，${t.name}`},e)})]})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`时限（毫秒）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`numeric`,value:m,onChange:e=>h(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`空间（MB）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`numeric`,value:g,onChange:e=>_(e.target.value)})]})]}),/* @__PURE__ */ (0,F.jsx)($t,{label:`知识点`,preset:e.topics,value:f,onChange:p}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`想法（可选，只写进给 agent 的指令，不保存到题目中）`}),/* @__PURE__ */ (0,F.jsx)(`textarea`,{className:`aho-input aho-textarea`,rows:4,value:v,placeholder:`题意、期望的做法、要卡掉的错误做法`,onChange:e=>y(e.target.value)})]}),b===null?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-error`,role:`alert`,children:b}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`会生成 spec.json、题面模板、题解模板和标程骨架，不使用 AI。没有改过的模板不算完成。`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-actions`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:e.onCancel,children:`取消`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:T,onClick:()=>w(!0),children:[/* @__PURE__ */ (0,F.jsx)(st,{size:13}),`新建并发送给 agent`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:T,children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新建题目`]})]})]})]})}function Bi(e){let{problem:t,disabled:n}=e,[r,i]=(0,l.useState)(!1),[a,o]=(0,l.useState)(``),[s,c]=(0,l.useState)(``),[u,d]=(0,l.useState)(null);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`重造数据`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`用 generator/ 中的生成器重新生成全部输入，再用标程生成答案。有变化的旧文件备份到 data-backup/。`}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:r,onChange:e=>i(e.target.checked)}),`只重算答案`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>void e.run(`generate:${t.path}`,`重造数据 ${t.name}`,{kind:`generate`,dir:t.path,answersOnly:r}),children:[/* @__PURE__ */ (0,F.jsx)(We,{size:13}),`重造数据`]})]})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`数据校验`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`用 validator.cpp 检查每个输入的格式与范围，并提示没有取到的上下界。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>void e.run(`validate:${t.path}`,`校验数据 ${t.name}`,{kind:`validate`,dir:t.path}),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`校验数据`]})]}),/* @__PURE__ */ (0,F.jsx)(ti,{checks:e.checks,kind:`validate`})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`自动对拍`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`与暴力比较的源码`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:a,onChange:e=>o(e.target.value),placeholder:`标程；填错解可寻找击杀数据`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`轮数`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`numeric`,value:s,onChange:e=>c(e.target.value),placeholder:`10000`})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>{let n=s.trim()===``?void 0:Number(s.trim());if(n!==void 0&&(!Number.isInteger(n)||n<1||n>1e6)){d(`轮数需为 1–1000000 之间的整数`);return}d(null);let r=a.trim();e.run(`stress:${t.path}`,`对拍 ${t.name}`,{kind:`stress`,dir:t.path,...r===``?{}:{source:r},...n===void 0?{}:{rounds:n}})},children:[/* @__PURE__ */ (0,F.jsx)(qe,{size:13}),`开始对拍`]})]}),u===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:u}),/* @__PURE__ */ (0,F.jsx)(ti,{checks:e.checks,kind:`stress`})]})]})}function Vi(e){let{problem:t,state:n}=e,r=t.path,[i,a]=(0,l.useState)(null);return(0,l.useEffect)(()=>{let e=!0;return ae(r).then(t=>{e&&a(t)}),()=>{e=!1}},[r,n]),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-preview`,children:[/* @__PURE__ */ (0,F.jsx)(`link`,{rel:`stylesheet`,href:O}),i===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取题面…`}):i.ok?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(Hi,{problem:t,statement:i.value,disabled:e.disabled,run:e.run}),i.value.warnings.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:e},t)),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-statement`,dangerouslySetInnerHTML:{__html:i.value.html}}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`修改 problem.md 后点击刷新即可更新。各 OJ 的字体与间距会略有不同，发布后仍需到网页上核对。`})]}):/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:i.error})]})}function Hi(e){let{problem:t,statement:{parts:n,misleading:r,trap:i},disabled:a}=e,[o]=(0,l.useState)(r);if(n.length===0)return null;let s=n.filter(e=>!e.shown).map(e=>e.key),c=(n,r)=>{e.run(`statement:${t.path}`,`保存题面设置 ${t.name}`,{kind:`statement-save`,dir:t.path,hide:n,misleading:r})},u=n.filter(e=>!e.present).map(e=>e.label),d=n.find(e=>e.key===`explanation`);return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-parts`,role:`group`,"aria-label":`题面包含的部分`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`包含`}),n.filter(e=>e.present).map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:e.shown,disabled:a,onChange:()=>c(e.shown?[...s,e.key]:s.filter(t=>t!==e.key),r)}),e.label]},e.key)),d?.shown===!0?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:r,disabled:a,onChange:()=>c(s,!r)}),`样例解释误导向`]}):null]}),r&&i!==null&&d?.shown===!0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:i.status===`caught`?`aho-ok`:`aho-warn`,children:i.message}):null,r!==o||r&&i?.status===`unset`?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`开关不会改写已有的样例解释，需要让 agent 重写。`}),/* @__PURE__ */ (0,F.jsx)(ji,{label:`重写 ${t.name} 的样例解释`,about:t.name,text:Re(t,r)})]}):null,/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`取消勾选的部分不进预览、整卷 PDF 与题目包，problem.md 保留原文，可以随时恢复。`,u.length===0?``:`题面中没有写：${u.join(`、`)}。`]})]})}let Ui=`problem.md`,Wi=[{key:`statement`,label:`题面`,stages:[`题面`]},{key:`solutions`,label:`解法`,stages:[`标程`]},{key:`data`,label:`样例与数据`,stages:[`样例`,`数据`]},{key:`tools`,label:`生成与校验`,stages:[]},{key:`other`,label:`其他`,stages:[`题解`]}],Gi={题面:Ui,标程:`std/std.cpp`,题解:`solution/solution.md`},Ki=/* @__PURE__ */ new Set([`sample`,`data`]);function qi(e){return e<1024?`${e} 字节`:e<1048576?`${(e/1024).toFixed(1)} KB`:`${(e/1024/1024).toFixed(1)} MB`}function Ji(e){let t=/* @__PURE__ */ new Map;for(let n of e){let e=t.get(n.folder);e===void 0?t.set(n.folder,[n]):e.push(n)}return t}function Yi(e){let{problem:t,state:n,active:r}=e,i=t.path,[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)(null),[u,d]=(0,l.useState)(/* @__PURE__ */ new Set);if((0,l.useEffect)(()=>{if(!r)return;let e=!0,t=setTimeout(()=>{oe(i).then(t=>{e&&o(t)})},120);return()=>{e=!1,clearTimeout(t)}},[i,n,r]),a===null)return/* @__PURE__ */ (0,F.jsx)(`section`,{className:`aho-section`,children:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取文件…`})});if(!a.ok)return/* @__PURE__ */ (0,F.jsx)(`section`,{className:`aho-section`,children:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:a.error})});let{files:f,more:p}=a.value,m=(f.find(e=>e.path===s)??f[0])?.path,h=je(t),g=e=>{let t=e.path.slice(e.folder===void 0?e.path.lastIndexOf(`/`)+1:e.folder.length+1);return/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:e.path===m?`is-active`:void 0,"aria-current":e.path===m?`true`:void 0,title:e.path,onClick:()=>c(e.path),children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:t}),e.note===void 0?null:/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.note})]},e.path)},_=(e,t)=>{let n=u.has(e),r=t.filter(e=>e.path.endsWith(`.in`)).length;return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-files-folder`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,"aria-expanded":n,onClick:()=>d(new Set(n?[...u].filter(t=>t!==e):[...u,e])),children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[e,`/`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:Ki.has(e)&&r>0?`${r} 组`:`${t.length} 个`})]}),n?t.map(g):null]},`${e}/`)};return/* @__PURE__ */ (0,F.jsx)(`section`,{className:`aho-section aho-files`,"aria-label":`题目文件`,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-files-split`,children:[/* @__PURE__ */ (0,F.jsxs)(`nav`,{className:`aho-files-list`,"aria-label":`文件列表`,children:[Wi.map(e=>{let t=f.filter(t=>t.group===e.key),n=e.stages.filter(e=>h.includes(e));return t.length===0&&n.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{role:`group`,"aria-label":e.label,children:[/* @__PURE__ */ (0,F.jsx)(`h4`,{children:e.label}),[...Ji(t)].map(([e,t])=>e===void 0?t.map(g):_(e,t)),n.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-warn`,children:e===`数据`&&t.some(e=>e.folder===`data`)?`数据不全`:`${t.some(t=>t.path===Gi[e])?`还没有写`:`缺`}${e}`},e))]},e.key)}),p?/* @__PURE__ */ (0,F.jsx)(`p`,{children:`文件太多，没有全部列出，其余的请打开目录查看。`}):null]}),m===void 0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`目录中还没有文件。`}):/* @__PURE__ */ (0,F.jsx)(Xi,{path:m,problem:t,state:n,active:r,disabled:e.disabled,run:e.run},m)]})})}function Xi(e){let{path:t,problem:n,state:r,active:i}=e,a=n.path,o=/\.md$/i.test(t),[s,c]=(0,l.useState)(!o),[u,d]=(0,l.useState)(null),[f,p]=(0,l.useState)(null),m=t===Ui&&!s;(0,l.useEffect)(()=>{if(!i||m)return;let e=!0;return se(a,t).then(t=>{e&&d(t)}),()=>{e=!1}},[a,t,r,i,m]);let h=u?.ok===!0?u.value:null,g=h?.text??null,_=async()=>{if(g===null)return;let e=await Promise.resolve(navigator.clipboard?.writeText(g).then(()=>!0)).catch(()=>!1)===!0;p({text:g,ok:e})},v;return v=m?/* @__PURE__ */ (0,F.jsx)(Vi,{problem:n,state:r,disabled:e.disabled,run:e.run}):u===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`正在读取…`}):u.ok?g===null?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`这不是文本文件，请打开目录查看。`}):g===``?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`空文件`}):!s&&h?.html!==void 0?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`link`,{rel:`stylesheet`,href:O}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-statement`,dangerouslySetInnerHTML:{__html:h.html}})]}):/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-files-text`,tabIndex:0,children:g}):/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:u.error}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-files-view`,children:[/* @__PURE__ */ (0,F.jsxs)(`header`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t}),h===null||m?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:qi(h.size)}),o?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-files-mode`,role:`group`,"aria-label":`显示方式`,children:[/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,"aria-pressed":!s,onClick:()=>c(!1),children:`预览`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,"aria-pressed":s,onClick:()=>c(!0),children:`原文`})]}):null,m||g===null||g===``||h?.truncated===!0?null:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn small`,onClick:()=>void _(),children:f?.text===g?f.ok?`已复制`:`无法复制，请手动选择`:`复制`})]}),!m&&h?.truncated===!0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-warn`,children:`文件较大，只显示开头一部分，完整内容请打开目录查看。`}):null,/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-files-body`,children:v})]})}let Zi={killed:`已被卡住`,alive:`仍能得满分`,weak:`没有按预期的方式出错`,unknown:`需要重新验题`,missing:`没有代码`};function Qi(e){let{problem:t,state:n,active:r,busy:i}=e,{path:a}=t,[o,s]=(0,l.useState)(null),[c,u]=(0,l.useState)(null),[d,f]=(0,l.useState)({});(0,l.useEffect)(()=>{if(!r||i)return;let e=!0;return ve({kind:`review`,dir:a}).then(t=>{if(!e)return;let n=t.ok?t.value.review:void 0;n!==void 0&&s(n),u(n===void 0?t.ok?t.value.message:t.error:null)}),()=>{e=!1}},[a,n,r,i]);let p=o?.items??[],m=e=>d[e.key]??e.default,h=p.filter(m),g=p.filter(e=>e.result!==void 0),_=g.filter(e=>e.result.findings.length>0);return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsxs)(`h3`,{children:[`题目审查`,/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-optional`,children:`可选`})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`选择要审查的项，发送给 agent，也可以复制提示词。审查只给建议，不改动题目，也不影响发布。结果保存后刷新面板查看。`}),p.length===0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-review-items`,children:p.map(e=>/* @__PURE__ */ (0,F.jsxs)(`label`,{children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:m(e),onChange:t=>f({...d,[e.key]:t.target.checked})}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.label}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:e.hint})]})]},e.key))}),c===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:c}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-review-actions`,children:[/* @__PURE__ */ (0,F.jsx)(ji,{label:`审查 ${t.name}`,about:t.name,text:ze(t,h),action:g.length===0?`让 agent 审查`:`让 agent 重新审查`,disabled:h.length===0}),_.length===0?null:/* @__PURE__ */ (0,F.jsx)(ji,{label:`按审查意见修改 ${t.name}`,about:t.name,text:Be(t,_),action:`让 agent 按意见修改`})]}),g.length===0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-verify`,children:g.map(e=>/* @__PURE__ */ (0,F.jsx)($i,{item:e},e.key))})]})}function $i(e){let{item:t}=e,n=t.result,{findings:r,difficulty:i,current:a,mistakes:o=[],tagsMissed:s=[],tagsAdded:c=[]}=n,l=r.filter(e=>e.level===`must`).length,u=o.some(e=>e.status===`alive`||e.status===`weak`);return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-verify-head`,children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:l>0||u?`warn`:`ok`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.label}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:$r(t.finishedAt)}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:l>0?`aho-verify-state is-warn`:`aho-verify-state`,children:r.length===0?`没有修改意见`:[...l>0?[`${l} 处需要修改`]:[],...r.length>l?[`${r.length-l} 条建议`]:[]].join(`，`)})]}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:n.summary}),/* @__PURE__ */ (0,F.jsx)(ei,{check:{changed:t.changed??[]},action:`重新审查`}),n.solution===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-review-solution`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:n.solved===!0?`审题者的做法`:`审题者没有想出满分做法`}),n.solution,n.complexity?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:n.complexity}):null]}),s.length===0&&c.length===0?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:[...s.length>0?[`现有标签中审题者没有提到：${s.join(`、`)}`]:[],...c.length>0?[`审题者另外提到：${c.join(`、`)}`]:[]].join(`；`)})]}),i===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-review-difficulty`,children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{children:[`估计难度 `,i,n.level?`，${n.level}`:``]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:a!=null&&Math.abs(a-i)>=2?`aho-warn`:`aho-hint`,children:a==null?`题目还没有设置难度`:a===i?`与现有设置相同`:`现有设置 ${a}${n.currentLevel?`，${n.currentLevel}`:``}`}),n.expected?/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-hint`,children:[`预计得分：`,n.expected]}):null]}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-review-list`,children:(n.reasons??[]).map(e=>/* @__PURE__ */ (0,F.jsx)(`li`,{children:e},e))})]}),o.length===0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-review-mistakes`,children:o.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:e.layer}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[e.idea,e.source===``?null:/* @__PURE__ */ (0,F.jsx)(`code`,{children:e.source})]}),e.status===void 0?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:e.status===`killed`?`aho-ok`:e.status===`missing`?`aho-hint`:`aho-warn`,title:(e.cases??[]).length===0?void 0:`出错的测试点：${e.cases.map(e=>e.replace(/\.in$/,``)).join(`、`)}`,children:Zi[e.status]})]},t))}),r.length===0?null:/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-review-findings`,children:r.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`li`,{className:e.level===`must`?`is-must`:void 0,children:[/* @__PURE__ */ (0,F.jsxs)(`p`,{children:[/* @__PURE__ */ (0,F.jsx)(`b`,{children:e.level===`must`?`需要修改`:`建议`}),e.where===``?null:/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.where}),e.issue]}),e.suggestion===``?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`改法：`,e.suggestion]})]},t))})]})}function ea(e){let{path:t}=e.problem,[n,r]=(0,l.useState)(``),[i,a]=(0,l.useState)(!1),[o,s]=(0,l.useState)(null),[c,u]=(0,l.useState)(!1),[d,f]=(0,l.useState)(!1),[p,m]=(0,l.useState)(null);(0,l.useEffect)(()=>{let e=!0;return ve({kind:`similar`,dir:t}).then(t=>{if(!e||!t.ok||t.value.similar===void 0)return;let{text:n}=t.value.similar;n!==``&&r(e=>e===``?n:e)}),()=>{e=!1}},[t]);let h=e=>{r(e),a(!0),s(null),f(!1),m(null)},g=async()=>{u(!0),f(!1),m(null);let e=await ve({kind:`similar`,dir:t,...i?{text:n}:{}});u(!1);let o=e.ok?e.value.similar:void 0;if(s(o??null),o===void 0)return m({text:e.ok?e.value.message:e.error,bad:!0});r(o.text),a(!1)},_=async e=>{if(o===null)return;f(!1);let t=await Promise.resolve(navigator.clipboard?.writeText(o.text).then(()=>!0)).catch(()=>!1);window.open(e.url,`_blank`,`noopener,noreferrer`),m(t===!0?{text:`已复制文字并打开 ${e.name}，粘贴后搜索。相似的题需要自己打开原题比较。`}:{text:`已打开 ${e.name}。浏览器不允许自动复制，请手动复制上面的文字。`,bad:!0})},v=e.disabled||c;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`原题查重`}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`用一到三句话写出抽象后的题意，不要写题名、背景故事、比赛信息与样例。检查只在本机进行，工作台不会替你提交。`}),/* @__PURE__ */ (0,F.jsx)(`textarea`,{className:`aho-input aho-textarea`,"aria-label":`抽象后的题意`,rows:4,value:n,disabled:c,onChange:e=>h(e.target.value),placeholder:`例如：给定 n 个正整数，每次选两个数合并成它们的和，代价为和的大小。求合并成一个数的最小总代价。`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,"aria-live":`polite`,children:c?`正在检查…`:o===null?`检查时保存到题目目录的 similar.txt。`:o.ok?`没有发现泄露题面的内容。`:`不能提交，请先修改。`}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:v||n.trim()===``,onClick:()=>void g(),children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`检查是否脱敏`]})]}),o?.errors.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:e},e)),o?.warnings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),o?.ok===!0?/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:d,onChange:e=>f(e.target.checked)}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:`我已读过上面的文字，同意公开给外部网站`})]}),o.sites.map(e=>/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:e.note}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:v||!d,onClick:()=>void _(e),children:[/* @__PURE__ */ (0,F.jsx)(ut,{size:13}),`复制并打开 `,e.name]})]},e.url))]}):null,p===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:p.bad===!0?`aho-form-error`:`aho-hint`,role:`status`,children:p.text})]})}let ta={std:`标程`,brute:`暴力`,wrong:`错解`},na={detail:`细节错误`,idea:`思路错误`,slow:`做法太慢`,close:`慢一档`};function ra(e){let{name:t}=e.problem,[n,r]=(0,l.useState)(null),i=e.active||n?.status===`running`;(0,l.useEffect)(()=>{let e=!1,n,a=async()=>{let o=await pe();e||(o.ok&&r(o.value.find(e=>e.problem===t)??null),i&&(n=setTimeout(()=>void a(),1e3)))};return a(),()=>{e=!0,clearTimeout(n)}},[t,i]);let a=e.checks.find(e=>e.kind===`verify`),o=n!==null&&n.report===void 0&&!(a!==void 0&&a.finishedAt>(n.finishedAt??``))?void 0:a,s=o??n,c=i?void 0:s?.report;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`一键验题`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:e.disabled||i,onClick:e.onStart,children:[/* @__PURE__ */ (0,F.jsx)(qe,{size:13}),i?`正在验题`:s===null?`开始验题`:`重新验题`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,"aria-live":`polite`,children:i?n?.status===`running`&&n.steps>0?`第 ${n.step} 份，共 ${n.steps} 份：${n.message}`:`准备评测`:s===null?`运行标程、暴力与全部错解，核对每份解法的预期结果。`:`${s.message}${s.finishedAt===void 0?``:`（${$r(s.finishedAt)} 的结果）`}`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,title:`适用于这台电脑上的全部题目，下次验题与评测时生效`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:e.retest.enabled,disabled:e.disabled||i,onChange:t=>e.onRetest(t.target.checked)}),`超时不到 `,e.retest.percent,`% 时自动重测，最多 `,e.retest.times,` 次`]}),/* @__PURE__ */ (0,F.jsx)(ia,{settings:e.judging,disabled:e.disabled||i,onSave:e.onJudging}),i?null:/* @__PURE__ */ (0,F.jsx)(ei,{check:o}),c===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[c.problems?.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:e},e)),c.warnings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),c.compile===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`C++ 编译选项 `,c.compile,`，C++ 时限 `,c.timeMs,` ms。`]}),c.machine==null||c.warnings.some(e=>e.includes(c.machine.message))?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:c.machine.message}),c.overscored===void 0||c.overscored.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-overscored`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:`得分过高的解法`}),/* @__PURE__ */ (0,F.jsx)(`ul`,{children:c.overscored.map(e=>/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(`b`,{children:e.source}),` `,e.score,` 分，上限 `,e.limit,` 分（`,e.kind===null?`没有标注类别`:na[e.kind],`）。`,e.stress.message]},e.source))})]}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-verify`,children:c.solutions.map(e=>/* @__PURE__ */ (0,F.jsx)(R,{solution:e,cases:c.cases},e.source))})]})]})}function ia(e){let{limitFactor:t,standardMs:n}=e.settings,[r,i]=(0,l.useState)(!1),[a,o]=(0,l.useState)(``),[s,c]=(0,l.useState)(``),u=()=>{o(String(t)),c(n===null?``:String(n)),i(!r)},d=()=>{e.onSave({limitFactor:Number(a),standardMs:s.trim()===``?null:Number(s)}),i(!1)};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,title:`适用于这台电脑上的全部题目，下次验题与评测时生效`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:n===null?`超过时限的 ${t} 倍算超时，没有设置标准环境`:`超时按标准环境换算判断，它运行基准程序用 ${n} ms`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,"aria-expanded":r,disabled:e.disabled,onClick:u,children:r?`取消`:`修改`})]}),r?/* @__PURE__ */ (0,F.jsxs)(`form`,{className:`aho-section`,onSubmit:e=>{e.preventDefault(),d()},children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`超过时限的几倍算超时`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`number`,min:1,max:10,step:`any`,required:!0,value:a,onChange:e=>o(e.target.value)})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`标准环境的用时（毫秒）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`number`,min:100,max:6e4,step:`any`,value:s,placeholder:`留空表示没有`,onChange:e=>c(e.target.value)})]})]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:`标准环境是正式评测的机器。把技能目录中的 generator/benchmark.cpp 提交到 OJ，填写它显示的毫秒数。设置后按换算用时判断，倍数不起作用；清空后保存就是清除。`}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-row`,children:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`submit`,className:`aho-btn primary`,disabled:e.disabled,children:`保存`})})]}):null]})}function aa(e){let{score:t,scoreMax:n}=e;return n==null||n===t?`${t} 分`:e.pending?.length?`${t} 到 ${n} 分`:`不超过 ${n} 分`}function R(e){let{solution:t}=e,n=t.problems.length===0&&t.settled!==!1;return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-verify-head`,children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:n?`ok`:`warn`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{children:t.source}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:ta[t.role]}),t.kind==null?null:/* @__PURE__ */ (0,F.jsx)(`span`,{children:na[t.kind]}),/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`预期 `,t.expect.join(` / `)]}),t.score===null?null:/* @__PURE__ */ (0,F.jsx)(`span`,{children:aa(t)}),t.maxMs===null?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`最慢 `,Math.round(t.maxMs),` ms`,t.convertedMs==null?``:`，换算约 ${Math.round(t.convertedMs)} ms`]}),t.timeMs===void 0||t.timeFactor===void 0||t.timeFactor===1?null:/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`时限 `,t.timeMs,` ms，C++ 的 `,t.timeFactor,` 倍`]}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:n?`aho-verify-state is-ok`:`aho-verify-state is-warn`,children:n?`符合预期`:t.problems.length===0?`待复测`:`不符合预期`})]}),t.keep==null?null:/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`允许满分，理由：`,t.keep]}),t.problems.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:e},e)),t.warnings.map(e=>/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint aho-warn`,children:e},e)),t.skipped?.length?/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`得分已有定论，其余 `,t.skipped.length,` 个测试点没有运行。`]}):null,/* @__PURE__ */ (0,F.jsx)(`ol`,{className:`aho-verify-cases`,"aria-label":`${t.source} 的各测试点结果`,children:e.cases.map(e=>{let n=t.cases[e];if(n===void 0)return null;let r=e.replace(/\.in$/,``),i=t.pending?.includes(e)===!0;return/* @__PURE__ */ (0,F.jsxs)(`li`,{className:`is-${n.verdict.toLowerCase()}`,title:`${e}：${i?`待复测，机器正忙时测得 `:``}${n.verdict}，${n.detail}`,children:[r,n.verdict===`AC`?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-sr`,children:`AC`}):/* @__PURE__ */ (0,F.jsxs)(`b`,{children:[n.verdict,i?`？`:``]})]},e)})})]})}let z=/* @__PURE__ */ new WeakMap;function oa(e,t,n,r){let{problem:i}=e,a=Kt(e,t),o=Pe(i,r),s=z.get(i);return(s===void 0||s.changed!==n||s.status!==o||s.tags!==a)&&(s={changed:n,status:o,tags:a,item:{key:i.name,title:Et(i.name).title,meta:n===0?o:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[o,/* @__PURE__ */ (0,F.jsxs)(`span`,{className:`aho-changed`,title:`${n} 个文件的改动没有保存为版本`,children:[`改 `,n]})]}),extra:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(qt,{entry:e,levels:t}),/* @__PURE__ */ (0,F.jsx)(_t,{label:`出题进度`,steps:Fe(i,r)})]})}},z.set(i,s)),s.item}let sa=[{key:`files`,label:`文件`},{key:`write`,label:`编写`},{key:`data`,label:`数据`},{key:`verify`,label:`验题`},{key:`publish`,label:`发布`},{key:`git`,label:`版本`}];function ca(e,t){let n=Ne(e,t);return n===`update`||n===`done`?`publish`:n===`write`?je(e).filter(e=>e!==`题解`).every(e=>e===`数据`)?`data`:`write`:n}let la={write:`wip`,verify:`wip`,publish:`ready`,update:`ready`,done:`done`};function ua(e){let t=(0,l.useRef)(null);return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,title:`导入 Hydro、HOJ 或 Polygon 的题目包`,disabled:e.busy!==null,onClick:()=>t.current?.click(),children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),e.busy===`import`?`导入中…`:`导入题目包`]}),/* @__PURE__ */ (0,F.jsx)(`input`,{ref:t,type:`file`,accept:`.zip,application/zip`,"aria-label":`选择题目包`,hidden:!0,onChange:t=>{let n=t.target.files?.[0];t.target.value=``,n!==void 0&&e.onImport(n)}})]})}function da(e){let t=e.state.problems??[],{problem:n}=e,[r,i]=(0,l.useState)(``),[a,o]=(0,l.useState)(`all`),[s,c]=(0,l.useState)(!1),[u,d]=(0,l.useState)(L),f=Ht(e.state),p=Ar(e.state,void 0).levels,m=(0,l.useMemo)(()=>Pt(t,p,f?.topics??[],f?.groups??[]),[t,p,f]),h=(0,l.useMemo)(()=>It(m,f?.groups??[]),[m,f]),[g,_]=(0,l.useState)(!1),[v,y]=(0,l.useState)(!1),[b,x]=(0,l.useState)({}),S=e.creating?/* @__PURE__ */ (0,F.jsx)(zi,{state:e.state,topics:f,busy:e.busy,run:e.run,onCreated:t=>{_(!0),e.onSelect(t),i(``),o(`all`),d(L)},onCancel:()=>e.onCreating(!1)}):null,C=/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:e.busy!==null,onClick:()=>e.onCreating(!0),children:[/* @__PURE__ */ (0,F.jsx)(Ye,{size:13}),`新建题目`]}),w=e.ticks.toggle,T=(0,l.useCallback)((e,t)=>{_(!1),w(e,t)},[w]);if(n===void 0)return S===null?/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-page`,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-placeholder`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:`还没有题目`}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:`新建一道题，或导入 Hydro、HOJ、Polygon 的题目包。`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[C,/* @__PURE__ */ (0,F.jsx)(ua,{busy:e.busy,onImport:e.onImport})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`当前根目录：`,/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:e.state.root})]})]})}):/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-page`,children:S});let{profiles:E}=e.state.oj,D=t.map(e=>la[Ne(e,E)]),ee={text:r,levels:u.levels,topics:Lt(h,u.groups,u.topics)},O=m.filter((e,t)=>(a===`all`||D[t]===a)&&Ft(e,ee)),k=u.levels.size+u.groups.size+u.topics.size,{ticks:A,job:j}=e,te=t.filter(e=>A.picked.has(e.name)),ne=O.length>0&&O.every(e=>A.picked.has(e.problem.name)),re=()=>{let e=new Set(O.map(e=>e.problem.name)),t=te.map(e=>e.name).filter(t=>!e.has(t));A.set(ne?t:[...t,...e])},M=e.state.batchView===`page`,ie={state:e.state,git:e.git,selected:te,disabled:e.busy!==null,run:e.run,onConnect:e.onConnect,onClear:()=>A.set([])},ae=!M||g?null:j===null?te.length>0?/* @__PURE__ */ (0,F.jsx)(_n,{...ie}):null:/* @__PURE__ */ (0,F.jsx)(En,{job:j,state:e.state,disabled:e.busy!==null,run:e.run,onDismiss:e.onDismiss,onOpenProblem:t=>{_(!0),e.onOpen(t)}}),oe=[{key:`all`,label:`全部`,count:t.length},{key:`wip`,label:`制作中`,count:D.filter(e=>e===`wip`).length},{key:`ready`,label:`待发布`,count:D.filter(e=>e===`ready`).length},{key:`done`,label:`已发布`,count:D.filter(e=>e===`done`).length}];return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(mt,{label:`题目列表`,items:O.map(t=>oa(t,p,ii(e.git,t.problem.name),E)),selected:S===null?n.name:void 0,onSelect:t=>{_(!0),e.onSelect(t)},ticks:{...A,toggle:T},startOpen:e.startOpen,forceOpen:S!==null||ae!==null&&v,onBack:()=>{e.onCreating(!1),y(!1)},top:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-list-top`,children:[/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-search-row`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,type:`search`,"aria-label":`搜索题目`,placeholder:`搜索题目、知识点`,value:r,onChange:e=>i(e.target.value)}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:k===0?`aho-btn`:`aho-btn is-active`,"aria-expanded":s,onClick:()=>c(!s),children:[`筛选`,k===0?``:` ${k}`]})]}),s?/* @__PURE__ */ (0,F.jsx)(Xt,{index:m,levels:p,counts:h,choice:u,onChange:d}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-filters`,role:`group`,"aria-label":`筛选题目`,children:[oe.map(e=>/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:e.key===a?`is-active`:void 0,"aria-pressed":e.key===a,onClick:()=>o(e.key),children:[e.label,/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.count})]},e.key)),/* @__PURE__ */ (0,F.jsx)(ht,{})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-new-row`,children:[C,/* @__PURE__ */ (0,F.jsx)(ua,{busy:e.busy,onImport:e.onImport})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-list-count`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{"aria-live":`polite`,children:[O.length===t.length?`共 ${t.length} 道`:`符合 ${O.length} 道`,te.length===0?``:`，已选 ${te.length} 道`]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-link`,disabled:O.length===0,onClick:()=>{_(!1),re()},children:ne?`取消全选`:`全选`})]})]}),empty:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-list-empty`,children:`没有符合条件的题目`}),children:S??ae??/* @__PURE__ */ (0,F.jsx)(ha,{state:e.state,git:e.git,problem:n,busy:e.busy,run:e.run,view:e.view,onView:e.onView,target:b[n.name]??`hydro`,onTarget:e=>x(t=>({...t,[n.name]:e})),onConnect:e.onConnect,output:e.output},n.name)}),S!==null||ae!==null&&v||j!==null&&!M||te.length===0&&j===null?null:M?/* @__PURE__ */ (0,F.jsx)(`div`,{className:ae===null?`aho-dock`:`aho-dock is-narrow-only`,role:`region`,"aria-label":`批量操作`,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-dock-bar`,children:[/* @__PURE__ */ (0,F.jsx)(`strong`,{children:j===null?`已选 ${te.length} 道题`:j.title}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,onClick:()=>{_(!1),y(!0)},children:`批量操作`}),j===null?/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn ghost`,onClick:()=>A.set([]),children:`清除`}):null]})}):/* @__PURE__ */ (0,F.jsx)(gn,{...ie})]})}let fa=[{label:`题面`,file:`problem.md`},{label:`标程`,file:`std/`},{label:`样例`,file:`sample/`},{label:`题解`,file:`solution/solution.md`}];function pa(e,t,n,r){let i=je(t);if(e===`files`)return{text:`查看内容`,done:!1};if(e===`write`){let e=fa.filter(e=>i.includes(e.label)).map(e=>e.label);return{text:e.length===0?`文件齐全`:`缺${e.join(`、`)}`,done:e.every(e=>e===`题解`)}}if(e===`data`)return i.includes(`数据`)?{text:`数据不全`,done:!1}:{text:`${t.badges.caseCount} 个测试点`,done:!0};if(e===`verify`)return{text:{none:`还没有验题`,ok:`全部符合预期`,failed:`没有通过`,stale:`结果已过期`,pending:`待复测`}[t.verified],done:t.verified===`ok`};if(e===`publish`){let e=Me(t,n);if(e.length===0)return{text:`还没有发布`,done:!1};let r=e.some(e=>e.stale);return{text:r?`有改动未更新`:`已发布`,done:!r}}let a=ii(r,t.name);return{text:r?.status===`ready`?a===0?`已保存`:`${a} 个文件未保存`:`未启用`,done:r?.status===`ready`&&a===0}}function ma(e,t,n){let r=je(t).filter(e=>e!==`题解`);if(e===`write`)return[`下一步：补齐${r.join(`、`)}`,`可以交给 agent，也可以自己编写。补齐后检查一次。`];if(e===`verify`)return t.verified===`failed`?[`下一步：处理没有通过的解法`,`不符合预期的解法与原因列在「验题」中，修正后重新验题。`]:t.verified===`pending`?[`下一步：复测`,`上次验题时机器正忙，有的测试点不能确定是否超时。空闲后重新验题，只会重跑这些测试点。`]:[`下一步：验题`,t.verified===`stale`?`上次验题之后有改动，重新运行一次。`:`运行标程、暴力与全部错解，确认数据能区分它们。`];let i=Me(t,n).filter(t=>e===`done`||t.stale).map(e=>n.find(t=>t.id===e.profileId).name).join(`、`);return e===`update`?[`下一步：更新 ${i} 上的题目`,`本地内容与线上可能不同。先核对差异，再确认更新。`]:e===`done`?[`已发布到 ${i}`,`本地没有新的改动。`]:[`下一步：发布`,`先预演核对，再确认发布。也可以导出题目包，自己上传。`]}function ha(e){let{problem:t,target:n}=e,{profiles:r}=e.state.oj,i=e.busy!==null,a=e.view??`files`,{folder:o,title:s}=Et(t.name),c=Ne(t,r),[l,u]=ma(c,t,r),f=Fe(t,r),p=f.filter(e=>e.done).length,m=Qr(t,e.state,i),h=e.busy===`verify:${t.path}`,g=new Set(m.filter(e=>e.changed.length>0).map(e=>e.kind===`verify`?`verify`:`data`)),_=()=>{e.run(`check:${t.path}`,`检查 ${t.name}`,{kind:`check`,dir:t.path})},v=()=>{e.onView(`verify`),e.run(`verify:${t.path}`,`一键验题 ${t.name}`,{kind:`verify`,dir:t.path})};return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(gt,{title:s,note:o,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:i,onClick:_,children:[/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}),`检查`]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:i,onClick:()=>void e.run(`open:${t.path}`,`打开目录 ${t.name}`,{kind:`open`,dir:t.path}),children:[/* @__PURE__ */ (0,F.jsx)(Je,{size:13}),`打开目录`]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-workflow`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-next`,children:[/* @__PURE__ */ (0,F.jsx)(vt,{value:p,total:f.length,text:`${p}/${f.length}`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:l}),/* @__PURE__ */ (0,F.jsxs)(`p`,{children:[u,c!==`write`&&je(t).includes(`题解`)?`题解还没有写，不影响这一步。`:``]})]}),c===`write`||t.verified===`failed`&&c===`verify`?/* @__PURE__ */ (0,F.jsx)(ji,{label:`继续制作 ${t.name}`,about:t.name,text:Ie(t),primary:!0}):null,c===`verify`?/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:t.verified===`failed`?`aho-btn`:`aho-btn primary`,disabled:i,onClick:v,children:[/* @__PURE__ */ (0,F.jsx)(qe,{size:13}),h?`正在验题`:t.verified===`none`?`开始验题`:`重新验题`]}):null,(c===`publish`||c===`update`)&&a!==`publish`?/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,onClick:()=>e.onView(`publish`),children:[/* @__PURE__ */ (0,F.jsx)(ct,{size:13}),Ae[c]]}):null]}),/* @__PURE__ */ (0,F.jsx)(Fi,{name:t.name}),/* @__PURE__ */ (0,F.jsx)(ga,{problem:t,profiles:r,git:e.git,view:a,stale:g,onView:e.onView}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-view`,hidden:a!==`files`,children:/* @__PURE__ */ (0,F.jsx)(Yi,{problem:t,state:e.state,active:a===`files`,disabled:i,run:e.run})}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-view`,hidden:a!==`write`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`题目文件`}),/* @__PURE__ */ (0,F.jsx)(`ul`,{className:`aho-rows`,children:fa.map(e=>{let n=!je(t).includes(e.label);return/* @__PURE__ */ (0,F.jsxs)(`li`,{children:[/* @__PURE__ */ (0,F.jsx)(yt,{tone:n?`ok`:`warn`}),/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.label}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:e.file}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:n?`aho-ok`:`aho-warn`,children:n?`已有`:`缺少`})]},e.label)})})]}),/* @__PURE__ */ (0,F.jsx)(ea,{problem:t,disabled:i})]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-view`,hidden:a!==`data`,children:/* @__PURE__ */ (0,F.jsx)(Bi,{problem:t,checks:m,disabled:i,run:e.run})}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-view`,hidden:a!==`verify`,children:[/* @__PURE__ */ (0,F.jsx)(ra,{problem:t,checks:m,active:h,disabled:i,onStart:v,retest:e.state.retest,onRetest:t=>void e.run(`retest`,`保存重测设置`,{kind:`retest-save`,settings:{enabled:t}}),judging:e.state.judging,onJudging:t=>void e.run(`judging`,`保存超时的判断方式`,{kind:`judging-save`,settings:t})}),/* @__PURE__ */ (0,F.jsx)(_a,{problem:t,disabled:i,run:e.run}),/* @__PURE__ */ (0,F.jsx)(Qi,{problem:t,state:e.state,active:a===`verify`,busy:i})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-view`,hidden:a!==`publish`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`发布到 OJ`}),/* @__PURE__ */ (0,F.jsx)(Mt,{state:e.state,problem:t,disabled:i,run:e.run,onConnect:e.onConnect})]}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`导出题目包`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`目标 OJ`}),/* @__PURE__ */ (0,F.jsx)(`select`,{className:`aho-select`,value:n,disabled:i,onChange:t=>e.onTarget(t.target.value),children:Object.keys(d).map(e=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:d[e]},e))})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:i,onClick:()=>void e.run(`build:${t.path}`,`构建 ${t.name}（${d[n]}）`,{kind:`build`,dir:t.path,target:n}),children:[/* @__PURE__ */ (0,F.jsx)(Ke,{size:13}),`构建`]})]}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[t.stages.find(e=>e.label===`打包`)?.done===!0?`已有最新的题目包，在题目目录旁边。`:`生成在题目目录旁边，用来自己上传。`,`上面的发布会自动打包，不需要先构建。`]})]})]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-view`,hidden:a!==`git`,children:/* @__PURE__ */ (0,F.jsx)(li,{git:e.git,problem:t,active:a===`git`,disabled:i,run:e.run})})]}),e.output]})}function ga(e){return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-views is-steps`,role:`group`,"aria-label":`出题步骤`,children:[sa.map(t=>{let{text:n,done:r}=pa(t.key,e.problem,e.profiles,e.git);return/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:t.key===e.view?`is-active`:void 0,"aria-pressed":t.key===e.view,onClick:()=>e.onView(t.key),children:[/* @__PURE__ */ (0,F.jsxs)(`strong`,{className:r?`is-done`:void 0,children:[r?/* @__PURE__ */ (0,F.jsx)(Ge,{size:13}):null,t.label,e.stale.has(t.key)?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-dot is-warn`,title:`有结果已过期`}):null]}),/* @__PURE__ */ (0,F.jsx)(`span`,{children:n})]},t.key)}),/* @__PURE__ */ (0,F.jsx)(ht,{})]})}function _a(e){let{problem:t}=e,[n,r]=(0,l.useState)(``),[i,a]=(0,l.useState)(``),[o,s]=(0,l.useState)(null);return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-section`,children:[/* @__PURE__ */ (0,F.jsx)(`h3`,{children:`本地评测`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fields`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`源码路径（相对题目目录）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:n,onChange:e=>r(e.target.value),placeholder:`不填时评测标程`})]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field is-short`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`时限（毫秒）`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,inputMode:`numeric`,value:i,onChange:e=>a(e.target.value),placeholder:`题目时限`})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:e.disabled,onClick:()=>{let r=n.trim(),a=i.trim()===``?void 0:Number(i.trim());a!==void 0&&(!Number.isInteger(a)||a<1||a>6e5)?s(`时限需为 1–600000 之间的整数（毫秒）`):(s(null),e.run(`judge:${t.path}`,`本地评测 ${t.name}`,{kind:`judge`,dir:t.path,...r===``?{}:{source:r},...a===void 0?{}:{timeLimitMs:a}}))},children:[/* @__PURE__ */ (0,F.jsx)(qe,{size:13}),`开始评测`]})]}),o===null?null:/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-form-error`,children:o})]})}let va=`
[data-aho-view] {
  --aho-border: var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.24));
  --aho-border-strong: var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.4));
  --aho-text: var(--dsw-alias-label-primary, #e8ecf3);
  --aho-text-2: var(--dsw-alias-label-secondary, #a3adbf);
  --aho-text-3: var(--dsw-alias-label-tertiary, #8590a4);
  /* The host's own primary color is black or white, so the accent takes its blue instead.
     Mixing in the text color keeps accent text readable on light and dark alike. */
  --aho-blue: var(--dsw-static-blue-500, #3b82f6);
  --aho-brand: color-mix(in srgb, var(--aho-blue) 72%, var(--aho-text));
  --aho-brand-fill: var(--dsw-static-blue-600, #2563eb);
  --aho-on-brand: #ffffff;
  --aho-danger: var(--dsw-alias-label-danger, #f27d8a);
  --aho-warning: var(--dsw-alias-label-warning, #e6a549);
  --aho-success: var(--dsw-alias-detail-success, #43c388);
  --aho-success-text: color-mix(in srgb, var(--aho-success) 72%, var(--aho-text));
  --aho-warning-text: color-mix(in srgb, var(--aho-warning) 72%, var(--aho-text));
  --aho-subtle: color-mix(in srgb, var(--aho-text) 4%, transparent);
  --aho-hover: color-mix(in srgb, var(--aho-text) 7%, transparent);
  --aho-track: color-mix(in srgb, var(--aho-text) 14%, transparent);
  --aho-selected: color-mix(in srgb, var(--aho-blue) 15%, transparent);
  --aho-input-bg: var(--dsw-specific-input-major, color-mix(in srgb, var(--aho-text) 3%, transparent));
  /* Cards sit on a slightly darker page in light themes and are slightly lighter than the page
     in dark ones. The lightness of the text tells the two apart, because a host may switch
     themes without setting color-scheme. Without relative colors, only borders separate them. */
  --aho-base: var(--dsw-alias-bg-base, Canvas);
  --aho-page: transparent;
  --aho-lift: transparent;
  --aho-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  --aho-ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  --aho-mono: var(--dsw-alias-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  --aho-font: var(--dsw-font-family, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);

  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--aho-text);
  font-family: var(--aho-font);
  font-size: 13.5px;
  line-height: 1.55;
  container-type: inline-size;
}
@supports (color: oklch(from red l c h)) {
  [data-aho-view] {
    --aho-page: oklch(from var(--aho-text) 0.45 0.03 h / clamp(0, (0.6 - l) * 0.2, 0.06));
    --aho-lift: oklch(from var(--aho-text) 1 0 0 / clamp(0, (l - 0.6) * 0.16, 0.05));
  }
}
[data-aho-view] *,
[data-aho-view] *::before,
[data-aho-view] *::after {
  box-sizing: border-box;
}
[data-aho-view] :is(h1, h2, h3, p) {
  margin: 0;
}
[data-aho-view] code {
  font-family: var(--aho-mono);
  font-size: 12px;
}
[data-aho-view] svg {
  flex: none;
}
.aho-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* --- navigation ----------------------------------------------------------- */
.aho-shell {
  display: flex;
  width: 100%;
  height: 100%;
}
.aho-main {
  position: relative;
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}
.aho-head {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: none;
  width: 176px;
  min-height: 0;
  padding: 18px 10px 12px;
  border-right: 1px solid var(--aho-border);
}
.aho-title {
  flex: none;
  padding: 0 10px;
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}
.aho-tabs {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  scrollbar-width: none;
}
.aho-tab {
  appearance: none;
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--aho-text-2);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s, color 0.15s;
}
.aho-tab:not(.is-active):hover {
  background: var(--aho-hover);
  color: var(--aho-text);
}
.aho-tab.is-active {
  color: var(--aho-brand);
  font-weight: 600;
}
.aho-btn.aho-refresh {
  justify-content: flex-start;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  font-size: inherit;
}
/* Groups of buttons with a sliding highlight: the buttons stay above it. */
:is(.aho-tabs, .aho-filters, .aho-views) > button {
  position: relative;
  z-index: 1;
}
.aho-highlight {
  position: absolute;
  z-index: 0;
  top: 0;
  left: 0;
  width: 0;
  pointer-events: none;
  transition: transform 0.28s var(--aho-ease), width 0.28s var(--aho-ease), height 0.28s var(--aho-ease);
}
.aho-tabs > .aho-highlight {
  border-radius: 9px;
  background: var(--aho-selected);
}
/* Thin moving line above the page while a command runs. */
.aho-activity {
  position: absolute;
  z-index: 2;
  top: 0;
  right: 0;
  left: 0;
  height: 2px;
  overflow: hidden;
}
.aho-activity::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 30%;
  border-radius: 1px;
  background: var(--aho-brand);
  animation: aho-slide 1.3s ease-in-out infinite;
}
.aho-tab-count {
  margin-left: auto;
  font-size: 12px;
  font-weight: 400;
  opacity: 0.75;
}
.aho-tab-new {
  margin-left: auto;
  padding: 0 6px;
  border-radius: 8px;
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
  font-size: 11px;
  font-weight: 600;
  line-height: 17px;
}

/* --- body ------------------------------------------------------------------ */
.aho-body {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
  background: var(--aho-page);
}
.aho-body > .aho-stack,
.aho-body > .aho-page,
.aho-body > .aho-placeholder {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  padding: 22px max(28px, (100% - 1180px) / 2) 32px;
}
.aho-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.aho-stack > * {
  flex: none;
}
.aho-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.aho-text {
  color: var(--aho-text-2);
}
.aho-hint {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-ok {
  color: var(--aho-success-text);
}
.aho-warn {
  color: var(--aho-warning-text);
}

/* --- list and detail ------------------------------------------------------- */
.aho-split {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
}
.aho-list-pane {
  display: flex;
  flex-direction: column;
  flex: none;
  width: 288px;
  min-height: 0;
  border-right: 1px solid var(--aho-border);
}
.aho-list-top {
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: none;
  padding: 14px 14px 8px;
}
.aho-filters,
.aho-views {
  position: relative;
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--aho-hover);
}
.aho-detail > .aho-workflow > .aho-views {
  align-self: flex-start;
  width: auto;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}
.aho-filters button,
.aho-views button {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: 1 0 auto;
  height: 26px;
  padding: 0 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--aho-text-2);
  font: inherit;
  font-size: 12.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s;
}
/* The count has a line of its own, so that four filters fit the narrow list with any number of problems. */
.aho-filters button {
  flex: 1 1 0;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  height: 40px;
  padding: 0 2px;
  line-height: 1.35;
}
.aho-filters button > span {
  font-size: 12px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.aho-views button {
  height: 30px;
  padding: 0 16px;
  font-size: 13px;
}
:is(.aho-filters, .aho-views) button:is(:hover, .is-active) {
  color: var(--aho-text);
}
:is(.aho-filters, .aho-views) button.is-active {
  font-weight: 600;
}
:is(.aho-filters, .aho-views) > .aho-highlight {
  border-radius: 7px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14);
}
.aho-items {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 4px 10px 14px;
  overflow: auto;
  list-style: none;
}
/* Rows outside the visible part of a long list are not laid out or painted. */
.aho-items > li {
  content-visibility: auto;
  contain-intrinsic-size: auto 84px;
}
.aho-item {
  appearance: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  margin-bottom: 2px;
  padding: 10px 12px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.15s;
}
.aho-item:not(.is-active):hover {
  background: var(--aho-hover);
}
.aho-item.is-active {
  background: var(--aho-selected);
}
.aho-item-line {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}
.aho-item-title {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-item-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-item-note {
  margin-top: -5px;
  overflow: hidden;
  font-size: 12.5px;
  color: var(--aho-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Mixing in the text color keeps every hue readable on light and dark alike. */
.aho-tag {
  --aho-tint: var(--aho-text-2);
  display: inline-block;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  padding: 0 7px;
  border: 1px solid transparent;
  border-radius: 5px;
  background: color-mix(in srgb, var(--aho-tint) 14%, transparent);
  color: color-mix(in srgb, var(--aho-tint) 44%, var(--aho-text));
  font: inherit;
  font-size: 11.5px;
  font-weight: 400;
  line-height: 18px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-tag.is-colored {
  --aho-tint: oklch(0.64 0.17 var(--aho-hue));
  background: color-mix(in srgb, var(--aho-tint) 20%, transparent);
}
/* Levels are outlined, so that they are not taken for a group of the same color. */
.aho-tag.is-level {
  flex: none;
  max-width: 60%;
  border-color: color-mix(in srgb, var(--aho-tint) 55%, transparent);
  background: transparent;
  font-weight: 600;
}
.aho-tag.is-tone-0 {
  --aho-tint: var(--aho-success);
}
.aho-tag.is-tone-1 {
  --aho-tint: var(--aho-warning);
}
.aho-tag.is-tone-2 {
  --aho-tint: var(--aho-danger);
}
.aho-tag small {
  margin-left: 4px;
  font-size: 11px;
  opacity: 0.8;
}
.aho-tag.is-choice {
  appearance: none;
  flex: 0 1 auto;
  max-width: 100%;
  font-size: 12px;
  line-height: 21px;
  cursor: pointer;
}
.aho-tag.is-choice:hover {
  border-color: var(--aho-tint);
}
.aho-tag.is-choice.is-active {
  border-color: var(--aho-brand-fill);
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
}
.aho-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 20px;
  overflow: hidden;
}
.aho-tags-more {
  flex: none;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-search-row {
  display: flex;
  gap: 6px;
}
.aho-search-row > .aho-input {
  flex: 1 1 0;
  min-width: 0;
}
.aho-search-row > .aho-btn {
  flex: none;
}
.aho-search-row > .aho-btn.is-active {
  border-color: var(--aho-brand);
  color: var(--aho-brand);
}
.aho-tag-filter {
  display: flex;
  flex-direction: column;
  gap: 7px;
  max-height: min(340px, 45vh);
  padding: 10px 11px;
  border: 1px solid var(--aho-border);
  border-radius: 10px;
  overflow: auto;
}
.aho-tag-filter h4 {
  margin: 0;
  font-size: 12px;
  font-weight: 600;
}
.aho-tag-choices {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 5px;
}
.aho-tag-choices.is-topics {
  padding-left: 8px;
  border-left: 2px solid var(--aho-border);
}
.aho-tag-foot,
.aho-list-count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.aho-list-count {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-fields .aho-field.aho-swatch-field {
  flex: 1 1 100%;
}
.aho-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.aho-swatches > .aho-tag {
  display: grid;
  flex: none;
  place-items: center;
  width: 26px;
  height: 26px;
  padding: 0;
  border-color: var(--aho-tint);
  cursor: pointer;
}
.aho-swatches input {
  margin: 0;
  accent-color: var(--aho-brand-fill);
}
.aho-list-empty {
  padding: 18px 22px;
  color: var(--aho-text-2);
}
.aho-detail {
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex: 1 1 auto;
  min-width: 0;
  overflow: auto;
  padding: 24px 32px 32px;
}
.aho-view {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.aho-view[hidden] {
  display: none;
}
.aho-detail > *,
.aho-workflow > * {
  flex: none;
  width: 100%;
  max-width: 1040px;
}
.aho-btn.aho-back {
  display: none;
}
.aho-detail-head {
  display: flex;
  align-items: flex-start;
  gap: 12px 16px;
  flex-wrap: wrap;
}
.aho-detail-name {
  flex: 1 1 200px;
  min-width: 0;
}
.aho-detail-name h2 {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.aho-detail-name p {
  margin-top: 2px;
  color: var(--aho-text-2);
  overflow-wrap: anywhere;
}
.aho-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* The gradient fills the border box: sized to the padding box it repeats under the border, and Chrome
   then draws the whole height of a card again for every tile, which makes long cards stutter. */
.aho-card,
.aho-form,
.aho-section,
.aho-hero,
.aho-detail > .aho-kv {
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  box-shadow: var(--aho-shadow);
}
.aho-section,
.aho-detail > .aho-kv {
  padding: 16px 18px;
}
.aho-section h3 {
  font-size: 14px;
  font-weight: 650;
}

/* --- progress marks -------------------------------------------------------- */
.aho-segments {
  display: flex;
  gap: 3px;
  width: 100%;
}
.aho-segments > span {
  flex: 1 1 0;
  height: 4px;
  border-radius: 2px;
  background: var(--aho-track);
  transition: background-color 0.3s;
}
.aho-segments > .is-done {
  background: var(--aho-success);
}
.aho-ring {
  position: relative;
  display: grid;
  place-items: center;
  flex: none;
  width: 44px;
  height: 44px;
  font-size: 12px;
  font-weight: 650;
}
.aho-ring svg {
  position: absolute;
  inset: 0;
}
.aho-ring circle {
  fill: none;
  stroke: var(--aho-track);
  stroke-width: 4;
}
.aho-ring circle + circle {
  stroke: var(--aho-success);
  transition: stroke-dasharray 0.5s var(--aho-ease);
  animation: aho-ring 0.7s var(--aho-ease);
}
.aho-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--aho-track);
}
.aho-dot.is-ok {
  background: var(--aho-success);
}
.aho-dot.is-warn {
  background: var(--aho-warning);
}
.aho-next {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 18px;
  border-radius: 14px;
  background: var(--aho-selected);
}
.aho-next > div {
  flex: 1 1 220px;
  min-width: 0;
}
.aho-next h3 {
  font-size: 14px;
  font-weight: 650;
}
.aho-next p {
  color: var(--aho-text-2);
}
.aho-next .aho-prompt {
  flex: 1 0 100%;
  color: var(--aho-text);
  user-select: all;
  overflow-wrap: anywhere;
}
.aho-detail > .aho-workflow > .aho-views.is-steps {
  align-self: stretch;
}
.aho-views.is-steps button {
  flex: 1 1 0;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  min-width: 104px;
  height: auto;
  padding: 9px 14px;
  text-align: left;
}
.aho-views.is-steps strong {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
}
.aho-views.is-steps svg {
  color: var(--aho-success-text);
}
.aho-views.is-steps button > span {
  max-width: 100%;
  overflow: hidden;
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
  text-overflow: ellipsis;
}

/* --- verification ---------------------------------------------------------- */
.aho-verify {
  display: flex;
  flex-direction: column;
  margin: 0 -18px -16px;
  padding: 0;
  border-top: 1px solid var(--aho-border);
  list-style: none;
}
.aho-verify > li {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 18px;
}
.aho-verify > li + li {
  border-top: 1px solid var(--aho-border);
}
.aho-overscored {
  padding: 10px 14px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--aho-warning) 12%, transparent);
}
.aho-overscored ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
.aho-overscored li {
  overflow-wrap: anywhere;
}
.aho-verify-head {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  flex-wrap: wrap;
  color: var(--aho-text-2);
}
.aho-verify-head strong {
  font-weight: 600;
  color: var(--aho-text);
  overflow-wrap: anywhere;
}
.aho-verify-state {
  margin-left: auto;
}
.aho-verify-state.is-ok {
  color: var(--aho-success-text);
}
.aho-verify-state.is-warn {
  color: var(--aho-warning-text);
}
.aho-verify-cases {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 12px;
}
.aho-verify-cases li {
  position: relative;
  min-width: 26px;
  padding: 1px 6px;
  border-radius: 6px;
  background: color-mix(in srgb, var(--aho-success) 16%, transparent);
  text-align: center;
}
.aho-verify-cases b {
  margin-left: 4px;
  font-weight: 650;
}
.aho-verify-cases .is-wa,
.aho-verify-cases .is-re {
  background: color-mix(in srgb, var(--aho-danger) 24%, transparent);
}
.aho-verify-cases .is-tle,
.aho-verify-cases .is-mle {
  background: color-mix(in srgb, var(--aho-warning) 26%, transparent);
}

/* --- review ---------------------------------------------------------------- */
.aho-optional {
  margin-left: 8px;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--aho-hover);
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-review-items {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px 20px;
}
.aho-review-items label {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.aho-review-items input {
  flex: none;
  margin-top: 3px;
}
.aho-review-items label > span {
  display: flex;
  flex-direction: column;
}
.aho-review-items strong {
  font-weight: 550;
}
.aho-review-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.aho-review-actions .aho-prompt {
  flex: 1 0 100%;
  overflow-wrap: anywhere;
  user-select: text;
}
.aho-review-solution {
  white-space: pre-line;
}
.aho-review-solution > strong {
  margin-right: 8px;
}
.aho-review-solution > .aho-hint {
  display: block;
}
.aho-review-difficulty {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 14px;
}
.aho-review-list,
.aho-review-mistakes,
.aho-review-findings {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-review-list {
  color: var(--aho-text-2);
}
.aho-review-mistakes > li {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: baseline;
}
.aho-review-mistakes code {
  margin-left: 8px;
}
.aho-review-findings > li {
  padding-left: 11px;
  border-left: 3px solid var(--aho-border-strong);
  overflow-wrap: anywhere;
  user-select: text;
}
.aho-review-findings > li.is-must {
  border-left-color: var(--aho-warning);
}
.aho-review-findings b {
  margin-right: 8px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-review-findings .is-must b {
  color: var(--aho-warning-text);
}
.aho-review-findings strong {
  margin-right: 8px;
  font-weight: 600;
}

/* --- contest analysis ------------------------------------------------------ */
.aho-fields .aho-field.is-wide {
  flex: 1 1 260px;
}
.aho-input.aho-file {
  padding: 0 10px 0 0;
  line-height: 28px;
}
.aho-file::file-selector-button {
  height: 100%;
  margin: 0 10px 0 0;
  padding: 0 12px;
  border: 0;
  border-right: 1px solid var(--aho-border-strong);
  background: transparent;
  font: inherit;
  color: inherit;
}
.aho-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  gap: 14px 24px;
}
.aho-histogram {
  min-width: 0;
  max-width: 620px;
  margin: 0;
}
.aho-histogram figcaption {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-histogram ol {
  display: flex;
  gap: 2px;
  margin: 6px 0 0;
  padding: 0;
  list-style: none;
}
.aho-histogram li {
  position: relative;
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-width: 0;
  font-size: 11px;
  text-align: center;
  color: var(--aho-text-2);
}
.aho-column-plot {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  height: 84px;
  border-bottom: 1px solid var(--aho-border-strong);
  font-variant-numeric: tabular-nums;
  color: var(--aho-text);
}
.aho-column-plot i {
  flex: none;
  max-width: 24px;
  width: 100%;
  margin: 0 auto;
  border-radius: 4px 4px 0 0;
  background: var(--aho-blue);
}
.aho-histogram li:hover .aho-column-plot {
  background: var(--aho-hover);
}
.aho-histogram li:hover::after {
  content: attr(data-tip);
  position: absolute;
  z-index: 2;
  bottom: 100%;
  left: 50%;
  padding: 4px 8px;
  border-radius: 6px;
  background: var(--aho-text);
  color: var(--dsw-alias-bg-base, #14181f);
  font-size: 12px;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}
.aho-histogram li:first-child:hover::after,
.aho-histogram li:nth-child(2):hover::after {
  left: 0;
  transform: none;
}
.aho-histogram li:last-child:hover::after,
.aho-histogram li:nth-last-child(2):hover::after {
  right: 0;
  left: auto;
  transform: none;
}
.aho-analysis .aho-bars dt {
  width: 9em;
}
.aho-analysis .aho-bar > span {
  background: var(--aho-blue);
}
.aho-analysis .aho-bar-value {
  min-width: 6em;
}

/* --- overview -------------------------------------------------------------- */
.aho-hero {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 20px 24px;
}
.aho-hero > div {
  flex: 1 1 auto;
  min-width: 0;
}
.aho-hero h2 {
  font-size: 20px;
  font-weight: 700;
  line-height: 1.35;
}
.aho-hero p {
  margin-top: 2px;
  color: var(--aho-text-2);
}
.aho-hero .aho-ring {
  width: 72px;
  height: 72px;
  font-size: 16px;
}
.aho-overview {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}
.aho-columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  align-items: start;
}
.aho-card,
.aho-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 16px 18px;
}
.aho-card-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 15px;
  font-weight: 650;
}
.aho-link {
  appearance: none;
  margin-left: auto;
  padding: 0;
  border: none;
  background: none;
  color: var(--aho-brand);
  font: inherit;
  font-size: 12.5px;
  font-weight: 400;
  cursor: pointer;
}
.aho-link:hover {
  text-decoration: underline;
}
.aho-rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-rows > li {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 42px;
  padding: 6px 0;
  border-top: 1px solid var(--aho-border);
}
.aho-rows.is-long > li {
  content-visibility: auto;
  contain-intrinsic-size: auto 42px;
}
.aho-rows > li:first-child {
  border-top: none;
}
.aho-rows > li > strong {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-rows > li > .aho-hint {
  flex: 1 1 auto;
  min-width: 0;
}
.aho-rows > li > .is-end {
  text-align: right;
  white-space: nowrap;
}
.aho-rows > li:has(> .aho-diff),
.aho-rows > li.is-open {
  flex-wrap: wrap;
}
.aho-rows > li.aho-preset-item > strong {
  flex: 0 0 auto;
  width: 8.5em;
}
.aho-rows > li.aho-preset-item > .aho-hint {
  flex-basis: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aho-rows > li.is-off > strong {
  color: var(--aho-text-3);
}
.aho-preset-state {
  color: var(--aho-text-3);
  font-size: 12px;
  white-space: nowrap;
}
.aho-preset-state.is-changed {
  color: var(--aho-brand);
}
.aho-preset-editor {
  display: flex;
  flex: 1 0 100%;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 6px 0 10px;
}
.aho-level {
  display: inline-flex;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--aho-border);
  border-radius: 7px;
}
.aho-level > span {
  color: var(--aho-text-3);
}
.aho-topic-group {
  margin: 14px 0 0;
  color: var(--aho-text-2);
  font-size: 12px;
  font-weight: 500;
}
.aho-rows > li:has(> .aho-diff) > .aho-hint {
  flex-basis: 0;
}
.aho-diff {
  flex: 1 0 100%;
  min-width: 0;
}
.aho-section > .aho-diff {
  flex: none;
}
.aho-diff > summary {
  color: var(--aho-text-2);
  font-size: 12px;
  cursor: pointer;
}
.aho-diff > .aho-pre {
  margin: 6px 0;
}
.aho-changed {
  color: var(--aho-warning-text);
}
.aho-changes {
  margin: 0;
  padding: 0;
  list-style: none;
  color: var(--aho-text-2);
  font-size: 12.5px;
}
.aho-changes > li {
  overflow-wrap: anywhere;
}
.aho-changes span {
  margin-right: 8px;
}
.aho-changes .is-new {
  color: var(--aho-success-text);
}
.aho-changes .is-modified {
  color: var(--aho-warning-text);
}
.aho-changes .is-deleted {
  color: var(--aho-danger);
}
.aho-changes code {
  color: var(--aho-text);
  font-family: var(--aho-mono);
}
.aho-rows .aho-segments {
  flex: none;
  width: 120px;
}
.aho-bars {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin: 0;
}
.aho-bars > div,
.aho-bars dd {
  display: flex;
  align-items: center;
  gap: 12px;
}
.aho-bars dt {
  flex: none;
  width: 2.4em;
}
.aho-bars dd {
  flex: 1 1 auto;
  margin: 0;
}
.aho-bar {
  flex: 1 1 auto;
  height: 8px;
  overflow: hidden;
  border-radius: 4px;
  background: var(--aho-track);
}
.aho-bar > span {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: var(--aho-success);
  transform-origin: left;
  transition: width 0.5s var(--aho-ease);
  animation: aho-grow 0.7s var(--aho-ease);
}
.aho-bar-value {
  flex: none;
  min-width: 2.6em;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--aho-text-2);
  text-align: right;
}
.aho-agents {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-agents li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
}
.aho-kv {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 20px;
  margin: 0;
}
.aho-kv.is-roomy {
  gap: 12px 24px;
}
.aho-kv dt {
  color: var(--aho-text-2);
  white-space: nowrap;
}
.aho-kv dd {
  min-width: 0;
  margin: 0;
  overflow-wrap: anywhere;
}
.aho-code {
  padding: 2px 6px;
  border-radius: 6px;
  background: var(--aho-hover);
  overflow-wrap: anywhere;
}
[data-aho-view] .aho-path {
  display: block;
  color: var(--aho-text-2);
}

/* --- controls -------------------------------------------------------------- */
.aho-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  height: 32px;
  padding: 0 13px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 9px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  color: var(--aho-text);
  font: inherit;
  font-size: 13px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background-color 0.15s, border-color 0.15s, color 0.15s, opacity 0.15s, transform 0.1s;
}
.aho-btn:active:not(:disabled) {
  transform: scale(0.97);
}
.aho-btn:hover:not(:disabled) {
  background: linear-gradient(var(--aho-hover), var(--aho-hover)) border-box, var(--aho-base);
}
.aho-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.aho-btn.small {
  height: 28px;
  padding: 0 11px;
  font-size: 12.5px;
}
.aho-btn.primary {
  border-color: transparent;
  background: var(--aho-brand-fill);
  color: var(--aho-on-brand);
  font-weight: 600;
}
.aho-btn.primary:hover:not(:disabled) {
  background: color-mix(in srgb, var(--aho-brand-fill) 88%, #000000);
}
.aho-btn.ghost {
  background: transparent;
  border-color: transparent;
  color: var(--aho-text-2);
}
.aho-btn.ghost:hover:not(:disabled) {
  color: var(--aho-text);
}
.aho-btn.danger {
  color: var(--aho-danger);
}
.aho-btn.danger.is-confirm {
  border-color: var(--aho-danger);
  background: color-mix(in srgb, var(--aho-danger) 12%, transparent);
}
.aho-btn.icon {
  background: transparent;
  width: 32px;
  padding: 0;
  border-color: transparent;
  color: var(--aho-text-2);
}
.aho-btn.is-loading > svg {
  animation: aho-spin 0.8s linear infinite;
}
.aho-input,
.aho-select {
  height: 32px;
  min-width: 0;
  padding: 0 10px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 9px;
  background: var(--aho-input-bg);
  color: var(--aho-text);
  font: inherit;
  font-size: 13px;
  transition: border-color 0.15s, box-shadow 0.15s;
}
:is(.aho-input, .aho-select):hover:not(:disabled) {
  border-color: color-mix(in srgb, var(--aho-text) 34%, transparent);
}
[data-aho-view] :is(.aho-input, .aho-select):focus-visible {
  border-color: var(--aho-blue);
  outline: 3px solid color-mix(in srgb, var(--aho-blue) 30%, transparent);
  outline-offset: 0;
}
.aho-select {
  appearance: none;
  padding-right: 30px;
  background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(-45deg, transparent 50%, currentColor 50%);
  background-position: right 15px center, right 10px center;
  background-size: 5px 5px;
  background-repeat: no-repeat;
  cursor: pointer;
}
.aho-select option {
  background: var(--dsw-alias-bg-base, Canvas);
  color: var(--aho-text);
}
.aho-input.aho-textarea {
  width: 100%;
  height: auto;
  padding: 8px 10px;
  box-sizing: border-box;
  line-height: 1.6;
  resize: vertical;
}
.aho-input.aho-masked {
  resize: none;
  -webkit-text-security: disc;
}
.aho-input.aho-source {
  font-family: var(--aho-mono);
  font-size: 12px;
  white-space: pre;
  overflow-x: auto;
  tab-size: 4;
}
[data-aho-view] :is(button, input, select, textarea, summary):focus-visible {
  outline: 2px solid var(--dsw-alias-monitor-focus-ring, var(--aho-brand));
  outline-offset: 1px;
}
[data-aho-view] :is(.aho-tab, .aho-item, .aho-views button, .aho-tag):focus-visible {
  outline-offset: -2px;
}
.aho-input::placeholder {
  color: var(--aho-text-3);
}
.aho-input:disabled,
.aho-select:disabled {
  opacity: 0.6;
}
[data-aho-view] input[type="checkbox"] {
  flex: none;
  width: 15px;
  height: 15px;
  margin: 0;
  accent-color: var(--aho-brand-fill);
}

/* --- forms ----------------------------------------------------------------- */
.aho-fields {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  flex-wrap: wrap;
}
.aho-fields .aho-field {
  flex: 0 1 200px;
}
.aho-fields .aho-field.is-short {
  flex-basis: 110px;
}
.aho-fields .aho-field.is-count {
  flex-basis: 84px;
}
.aho-fields .aho-field.is-tags {
  flex: 1 1 180px;
}
.aho-sign-in {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}
.aho-sign-in > .aho-form-grid {
  align-self: stretch;
}
.aho-switch {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 9px;
  background: var(--aho-track);
}
.aho-switch > button {
  height: 26px;
  padding: 0 12px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--aho-text-2);
  font: inherit;
  cursor: pointer;
}
.aho-switch > button[aria-pressed='true'] {
  background: var(--aho-base);
  color: var(--aho-text);
  font-weight: 600;
  box-shadow: var(--aho-shadow);
}
.aho-pick-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 6px;
}
.aho-form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
}
.aho-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.aho-field > span {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-field > label {
  font-size: 12.5px;
  color: var(--aho-text-2);
}
.aho-new-row {
  display: flex;
  gap: 6px;
}
.aho-new-row > .aho-btn {
  flex: 1 1 0;
}
.aho-topic-picker {
  position: relative;
}
.aho-topic-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  height: auto;
  min-height: 32px;
  padding-block: 4px;
  box-sizing: border-box;
  cursor: text;
}
.aho-topic-box:focus-within {
  border-color: var(--aho-blue);
  outline: 3px solid color-mix(in srgb, var(--aho-blue) 30%, transparent);
}
[data-aho-view] .aho-topic-box > input {
  flex: 1 1 90px;
  min-width: 0;
  height: 22px;
  padding: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: inherit;
  font: inherit;
}
.aho-topic-box > .aho-tag {
  max-width: 100%;
  line-height: 20px;
  cursor: pointer;
}
.aho-topic-box > .aho-tag > span {
  margin-left: 5px;
  opacity: 0.7;
}
.aho-topic-box > .aho-tag:hover {
  border-color: var(--aho-tint);
}
.aho-topic-list {
  position: absolute;
  z-index: 5;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  min-width: 200px;
  max-height: 260px;
  padding: 6px;
  border: 1px solid var(--aho-border-strong);
  border-radius: 10px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)), var(--aho-base);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.18);
  overflow: auto;
}
/* The window scrolls, so a floating list would be cut off at its edge. */
.aho-dock-window .aho-topic-list {
  position: static;
  max-height: 180px;
  margin-top: 4px;
  box-shadow: none;
}
.aho-dock-window .aho-fields:has(.aho-topic-picker) {
  align-items: flex-start;
}
.aho-topic-list > .aho-hint {
  margin: 6px;
}
.aho-topic-list h5 {
  margin: 8px 6px 3px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--aho-text-2);
}
.aho-topic-list [role='option'] {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 6px;
  border-radius: 7px;
  cursor: pointer;
}
.aho-topic-list [role='option']:hover {
  background: color-mix(in srgb, var(--aho-text) 6%, transparent);
}
.aho-topic-list [role='option'].is-active {
  background: color-mix(in srgb, var(--aho-brand) 14%, transparent);
}
.aho-topic-list small {
  flex: none;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 32px;
  white-space: nowrap;
}
.aho-form-error {
  color: var(--aho-danger);
}
.aho-form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.aho-picker {
  display: flex;
  flex-direction: column;
  max-height: 260px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--aho-border);
  border-radius: 10px;
}
.aho-pick {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 8px;
  border-radius: 7px;
  cursor: pointer;
  content-visibility: auto;
  contain-intrinsic-size: auto 33px;
}
.aho-pick:hover {
  background: var(--aho-hover);
}

/* --- instructions for an agent --------------------------------------------- */
.aho-dialog {
  width: min(560px, calc(100vw - 32px));
  max-height: calc(100vh - 48px);
  box-sizing: border-box;
  padding: 18px 20px;
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  background: var(--dsw-alias-bg-overlay, var(--aho-base));
  color: var(--aho-text);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.3);
}
.aho-dialog[open] {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.aho-dialog::backdrop {
  background: rgba(0, 0, 0, 0.35);
}
.aho-dialog h2 {
  font-size: 15px;
  font-weight: 650;
}
.aho-dialog p {
  overflow-wrap: anywhere;
}
.aho-instruction {
  min-height: 60px;
  overflow: auto;
  padding: 10px 12px;
  border: 1px solid var(--aho-border);
  border-radius: 9px;
  background: var(--aho-subtle);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-inbox {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
:is(ul.aho-inbox, .aho-inbox > ul) {
  margin: 0;
  padding: 0;
  list-style: none;
}
.aho-inbox-item strong {
  font-weight: 550;
  overflow-wrap: anywhere;
}
.aho-inbox-actions {
  display: flex;
  gap: 10px;
  margin-left: auto;
}
.aho-send {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 8px;
}
.aho-inbox-summary {
  padding-left: 16px;
  color: var(--aho-text-2);
  white-space: pre-line;
  overflow-wrap: anywhere;
}

/* --- banners / placeholders ------------------------------------------------ */
.aho-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 11px;
  background: var(--aho-selected);
}
.aho-banner.is-warn {
  background: color-mix(in srgb, var(--aho-warning) 14%, transparent);
}
.aho-banner.is-error {
  background: color-mix(in srgb, var(--aho-danger) 14%, transparent);
}
.aho-banner.is-top {
  flex: none;
  margin: 12px 20px;
}
.aho-banner > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-banner .aho-btn {
  margin-left: auto;
}
.aho-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: min(420px, 100%);
  text-align: center;
  color: var(--aho-text-2);
}
.aho-placeholder h2 {
  font-size: 18px;
  font-weight: 650;
  color: var(--aho-text);
}
.aho-placeholder p {
  max-width: 60ch;
}
.aho-fatal {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 28px;
}
.aho-fatal h2 {
  font-size: 18px;
}
.aho-fatal-msg {
  font-family: var(--aho-mono);
  font-size: 12.5px;
  color: var(--aho-danger);
  overflow-wrap: anywhere;
}

/* --- command output -------------------------------------------------------- */
.aho-log {
  display: flex;
  flex-direction: column;
  flex: none;
  max-height: 42%;
  min-height: 0;
  border-top: 1px solid var(--aho-border);
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  animation: aho-rise 0.24s var(--aho-ease);
}
.aho-detail > .aho-log {
  max-height: none;
  border: 1px solid var(--aho-border);
  border-radius: 14px;
  box-shadow: var(--aho-shadow);
}
.aho-log-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  min-width: 0;
  padding: 8px 8px 8px 16px;
}
.aho-log-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-log-tone {
  flex: none;
  font-size: 12.5px;
  font-weight: 600;
}
.aho-log-tone.is-ok {
  color: var(--aho-success-text);
}
.aho-log-tone.is-error {
  color: var(--aho-danger);
}
.aho-log-tone.is-running {
  color: var(--aho-brand);
}
.aho-log-meta {
  flex: none;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-log-actions {
  display: flex;
  align-items: center;
  flex: none;
  margin-left: auto;
}
.aho-log-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  overflow: auto;
  padding: 0 16px 14px;
}
.aho-log-msg {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-log-argv {
  color: var(--aho-text-2);
  overflow-wrap: anywhere;
}
.aho-log-label {
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-log-label.is-error {
  color: var(--aho-danger);
}
.aho-pre {
  max-height: 280px;
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  border-radius: 9px;
  background: var(--aho-hover);
  font-family: var(--aho-mono);
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.aho-pre.is-error {
  color: var(--aho-danger);
}
.aho-running {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--aho-text-2);
}
.aho-progress {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.aho-progress-bar {
  width: 120px;
  height: 6px;
  overflow: hidden;
  border-radius: 3px;
  background: var(--aho-track);
}
.aho-progress-bar > span {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: var(--aho-brand);
  transition: width 0.4s var(--aho-ease);
}
.aho-spinner {
  display: inline-block;
  flex: none;
  width: 13px;
  height: 13px;
  border: 2px solid var(--aho-track);
  border-top-color: var(--aho-brand);
  border-radius: 50%;
  animation: aho-spin 0.8s linear infinite;
}

/* --- motion ---------------------------------------------------------------- */
/* Content enters once when it is mounted. Only opacity and transform move, so it stays smooth. */
.aho-body > .aho-stack > *,
.aho-detail > :not(.aho-back, .aho-workflow, .aho-log),
.aho-workflow > :not(.aho-view),
.aho-view > *,
.aho-body > .aho-page {
  animation: aho-rise 0.24s var(--aho-ease) backwards;
}
.aho-body > .aho-stack > :nth-child(2),
.aho-workflow > :nth-child(2),
.aho-view > :nth-child(2) {
  animation-delay: 30ms;
}
.aho-body > .aho-stack > :nth-child(n + 3),
.aho-workflow > :nth-child(3),
.aho-view > :nth-child(n + 3) {
  animation-delay: 60ms;
}
/* Shapes of the page while the first state loads; a fast answer never shows them. */
.aho-skeleton {
  animation: aho-fade 0.2s 0.15s backwards;
}
.aho-skeleton > div {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 16px;
}
.aho-skeleton span:not(.aho-sr) {
  height: 112px;
  border-radius: 14px;
  background: var(--aho-hover);
  animation: aho-pulse 1.4s ease-in-out infinite alternate;
}
.aho-skeleton > div > span:not(.aho-sr) {
  height: 260px;
}
@keyframes aho-spin {
  to { transform: rotate(360deg); }
}
@keyframes aho-rise {
  from { opacity: 0; transform: translateY(6px); }
}
@keyframes aho-fade {
  from { opacity: 0; }
}
@keyframes aho-pulse {
  to { opacity: 0.5; }
}
@keyframes aho-ring {
  from { stroke-dasharray: 0 100; }
}
@keyframes aho-grow {
  from { transform: scaleX(0); }
}
@keyframes aho-slide {
  from { transform: translateX(-100%); }
  to { transform: translateX(334%); }
}

/* --- text ------------------------------------------------------------------ */
.aho-notes + .aho-notes {
  margin-top: 8px;
}
.aho-notes > summary {
  cursor: pointer;
  font-weight: 600;
}
.aho-workflow {
  display: contents;
}
.aho-workflow[hidden] {
  display: none;
}
.aho-parts {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--aho-border);
}
.aho-parts .aho-row {
  flex-wrap: wrap;
  column-gap: 16px;
}
.aho-statement {
  contain: content;
  max-width: 820px;
  padding: 8px 10px;
  overflow-x: auto;
  font-size: 15px;
  line-height: 1.75;
  overflow-wrap: break-word;
}
.aho-statement > :first-child {
  margin-top: 0;
}
.aho-statement > :last-child {
  margin-bottom: 0;
}
.aho-statement h1 {
  margin: 0 0 16px;
  font-size: 22px;
}
.aho-statement h2 {
  margin: 24px 0 8px;
  font-size: 17px;
}
.aho-statement h3 {
  margin: 18px 0 6px;
  font-size: 15px;
}
.aho-statement p,
.aho-statement ul,
.aho-statement ol,
.aho-statement table,
.aho-statement blockquote {
  margin: 10px 0;
}
.aho-statement ul,
.aho-statement ol {
  padding-left: 26px;
}
.aho-statement blockquote {
  padding-left: 14px;
  border-left: 3px solid var(--aho-border-strong);
  color: var(--aho-text-2);
}
.aho-statement pre {
  margin: 10px 0;
  padding: 12px 14px;
  overflow-x: auto;
  border-radius: 9px;
  background: var(--aho-hover);
  line-height: 1.55;
}
.aho-statement code {
  font-family: var(--aho-mono);
  font-size: 13px;
}
.aho-statement :not(pre) > code {
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--aho-hover);
}
.aho-statement table {
  border-collapse: collapse;
}
.aho-statement th,
.aho-statement td {
  padding: 6px 12px;
  border: 1px solid var(--aho-border-strong);
}
.aho-statement th {
  background: var(--aho-subtle);
}
.aho-statement img {
  max-width: 100%;
}
.aho-statement a,
.aho-attachment {
  color: var(--aho-brand);
}
.aho-statement .katex-display {
  overflow: auto hidden;
}
.aho-markdown {
  font-size: 13px;
  line-height: 1.6;
  overflow-x: auto;
}
.aho-markdown h3 {
  margin: 12px 0 4px;
  font-size: 13px;
}
.aho-markdown p,
.aho-markdown ul,
.aho-markdown table {
  margin: 4px 0;
}
.aho-markdown ul {
  padding-left: 20px;
}
.aho-markdown table {
  border-collapse: collapse;
}
.aho-markdown th,
.aho-markdown td {
  padding: 3px 8px;
  border: 1px solid var(--aho-border);
  text-align: left;
}
.aho-list,
.aho-steps {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin: 0;
  padding-left: 20px;
  color: var(--aho-text-2);
}
.aho-steps strong {
  color: var(--aho-text);
}

/* --- narrower panels ------------------------------------------------------- */
/* A rail of icons; the names stay readable for screen readers and as tooltips. */
/* --- several contests -------------------------------------------------------- */
.aho-list-top > .aho-views button {
  flex: 1 1 0;
  height: 26px;
  padding: 0 8px;
  font-size: 12.5px;
}
.aho-include {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  padding: 4px 14px 14px;
  overflow: auto;
}
.aho-include label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 4px;
}
.aho-include input {
  flex: none;
  margin: 4px 0 0;
}
.aho-include label > span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-include strong {
  font-weight: 600;
}
.aho-include .aho-hint {
  display: block;
}
.aho-weak > li > strong {
  flex: none;
}
.aho-section-head {
  display: flex;
  align-items: center;
  gap: 8px 14px;
  flex-wrap: wrap;
}
.aho-section-head > :last-child {
  margin-left: auto;
}
.aho-scale {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--aho-text-2);
}
.aho-scale i {
  width: 18px;
  height: 11px;
  border-radius: 3px;
}
.aho-scale .aho-weak-key {
  margin-left: 10px;
}
.aho-heat-wrap {
  overflow-x: auto;
}
.aho-heat {
  width: 100%;
  border-collapse: separate;
  border-spacing: 3px;
  font-variant-numeric: tabular-nums;
}
.aho-heat th {
  padding: 2px 6px;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--aho-text-2);
  white-space: nowrap;
}
.aho-heat thead small {
  display: block;
  font-size: 11.5px;
}
.aho-heat tbody th {
  font-size: 13.5px;
  color: var(--aho-text);
  text-align: left;
}
.aho-heat tbody th small {
  margin-left: 6px;
  font-size: 12px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-heat tr.is-part th {
  padding-left: 27px;
  color: var(--aho-text-2);
}
.aho-heat th button {
  appearance: none;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.aho-heat th button::before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 5px;
  margin: 0 9px 2px 3px;
  border: solid currentColor;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(-45deg);
  transition: transform 0.15s;
}
.aho-heat th button[aria-expanded="true"]::before {
  transform: rotate(45deg);
}
.aho-heat td {
  position: relative;
  min-width: 62px;
  padding: 5px 12px;
  border-radius: 6px;
  text-align: center;
  white-space: nowrap;
}
.aho-heat td small {
  margin-left: 5px;
  font-size: 11.5px;
  color: var(--aho-text-2);
}
.aho-heat td:not([style]) {
  color: var(--aho-text-2);
}
:is(.aho-heat td, .aho-scale i)[style] {
  background: color-mix(in srgb, var(--aho-blue) calc(var(--aho-rate) * 42%), var(--aho-subtle));
}
.aho-heat td.is-weak::after,
.aho-weak-key::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--aho-warning);
}
.aho-heat td.is-weak::after {
  position: absolute;
  top: 5px;
  right: 5px;
}
.aho-weak-key::before {
  display: inline-block;
  margin-right: 5px;
}
.aho-people {
  width: 100%;
  border-collapse: collapse;
}
.aho-people :is(th, td) {
  padding: 7px 12px 7px 0;
  border-top: 1px solid var(--aho-border);
  text-align: left;
  overflow-wrap: anywhere;
}
.aho-people th {
  border-top: none;
  font-size: 12.5px;
  font-weight: 400;
  color: var(--aho-text-2);
}
.aho-people td:last-child {
  text-align: right;
}
.aho-people .aho-input {
  width: 100%;
  min-width: 90px;
  max-width: 180px;
}
.aho-people .aho-select {
  max-width: 150px;
}

/* --- operations on several entries ----------------------------------------- */
.aho-items > li.has-tick {
  position: relative;
}
.has-tick > input {
  position: absolute;
  z-index: 1;
  top: 14px;
  left: 12px;
  width: 14px;
  height: 14px;
  margin: 0;
  opacity: 0.45;
  accent-color: var(--aho-brand-fill);
  cursor: pointer;
  transition: opacity 0.15s;
}
.has-tick > .aho-item {
  padding-left: 38px;
}
.has-tick:hover > input,
.has-tick > input:is(:checked, :focus-visible) {
  opacity: 1;
}
.has-tick.is-ticked > .aho-item:not(.is-active) {
  background: color-mix(in srgb, var(--aho-blue) 8%, transparent);
}
.aho-dock {
  position: relative;
  z-index: 3;
  flex: none;
  padding: 10px 14px 12px;
  border-top: 1px solid var(--aho-border);
  animation: aho-rise 0.2s var(--aho-ease);
}
.aho-dock.is-inline {
  position: sticky;
  bottom: -20px;
  padding: 0;
  border: none;
}
.aho-dock.is-inline > .aho-dock-window {
  right: 0;
  width: min(560px, 100%);
}
.aho-dock.is-narrow-only {
  display: none;
}
.aho-dock-bar,
.aho-dock-window {
  border: 1px solid var(--aho-border-strong);
  border-radius: 14px;
  background: linear-gradient(var(--aho-lift), var(--aho-lift)), var(--aho-base);
}
.aho-dock-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px 8px 16px;
}
.aho-dock-bar > strong {
  flex: 1 1 0;
  min-width: 0;
  overflow: hidden;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-dock-bar > .aho-btn.is-open:not(.primary) {
  border-color: var(--aho-brand);
  color: var(--aho-brand);
}
.aho-dock-window {
  position: absolute;
  right: 14px;
  bottom: calc(100% + 6px);
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(760px, calc(100% - 28px));
  max-height: min(60vh, 560px);
  overflow: auto;
  padding: 16px 18px;
  box-shadow: 0 10px 32px rgba(0, 0, 0, 0.18);
  animation: aho-rise 0.18s var(--aho-ease);
}
.aho-dock-window > * {
  flex: none;
}
.aho-dock-window > h3 {
  padding-right: 34px;
  font-size: 14px;
  font-weight: 650;
}
.aho-dock-window > .aho-btn.icon {
  position: absolute;
  top: 11px;
  right: 11px;
}
/* The window is a card already. */
.aho-dock-window .aho-section {
  padding: 0;
  border: none;
  background: none;
  box-shadow: none;
}
.aho-dock-window .aho-section > h3 {
  font-size: 13px;
}
.aho-dock-bar > .aho-btn,
.aho-dock .aho-btn.is-folded {
  white-space: nowrap;
}
.aho-dock .aho-btn.is-folded {
  display: none;
}
.aho-batch-list {
  max-height: 240px;
  overflow: auto;
}
.aho-batch-progress .aho-progress-bar {
  display: block;
  width: 100%;
}
.aho-topic-ticks > li > input {
  flex: none;
  margin: 0;
  accent-color: var(--aho-brand-fill);
}

@container (max-width: 900px) {
  .aho-dock-bar > .aho-btn.is-foldable {
    display: none;
  }
  .aho-dock .aho-btn.is-folded {
    display: inline-flex;
  }
}
.aho-section.aho-files {
  container: aho-files / inline-size;
  padding: 0;
}
.aho-files-split {
  display: grid;
  grid-template-columns: 210px minmax(0, 1fr);
}
.aho-files-list {
  position: sticky;
  top: 0;
  align-self: start;
  max-height: 82vh;
  padding: 8px;
  overflow-y: auto;
}
.aho-files-list h4 {
  margin: 0;
  padding: 8px 8px 3px;
  color: var(--aho-text-3);
  font-size: 12px;
  font-weight: 400;
}
.aho-files-list p {
  margin: 0;
  padding: 5px 8px;
  font-size: 12px;
}
.aho-files-list button {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 5px 8px;
  border: none;
  border-radius: 7px;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.aho-files-list button:hover {
  background: var(--aho-hover);
}
.aho-files-list button.is-active {
  background: var(--aho-selected);
  color: var(--aho-brand);
  font-weight: 600;
}
.aho-files-list button > span:first-child {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aho-files-list button > span + span {
  flex: none;
  color: var(--aho-text-3);
  font-size: 12px;
  font-weight: 400;
}
.aho-files-folder > button ~ button {
  padding-left: 22px;
}
.aho-files-view {
  min-width: 0;
  border-left: 1px solid var(--aho-border);
}
.aho-files-view > header {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 47px;
  padding: 7px 16px;
  border-bottom: 1px solid var(--aho-border);
}
.aho-files-view > header > strong {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.aho-files-view > p {
  margin: 0;
  padding: 10px 16px 0;
}
.aho-files-mode {
  display: flex;
  padding: 2px;
  border-radius: 7px;
  background: var(--aho-hover);
}
.aho-files-mode button {
  padding: 3px 10px;
  border: none;
  border-radius: 5px;
  background: none;
  color: var(--aho-text-2);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.aho-files-mode button[aria-pressed="true"] {
  background: linear-gradient(var(--aho-lift), var(--aho-lift)) border-box, var(--aho-base);
  color: var(--aho-text);
  font-weight: 600;
}
.aho-files-body {
  padding: 14px 16px;
}
.aho-preview {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.aho-files-text {
  max-height: 75vh;
  margin: 0;
  overflow: auto;
  font-family: var(--aho-mono);
  font-size: 12.5px;
  line-height: 1.6;
  tab-size: 4;
}
:is(.aho-files-list, .aho-files-mode) button:focus-visible {
  outline: 2px solid var(--aho-brand);
  outline-offset: -2px;
}
@container aho-files (max-width: 520px) {
  .aho-files-split {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-files-list {
    position: static;
    max-height: 240px;
  }
  .aho-files-view {
    border-top: 1px solid var(--aho-border);
    border-left: none;
  }
}

@container (min-width: 701px) and (max-width: 1080px) {
  .aho-head {
    width: 57px;
  }
  .aho-title,
  .aho-tab-count {
    display: none;
  }
  .aho-tab-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .aho-tab-new {
    position: absolute;
    top: 6px;
    right: 6px;
    width: 8px;
    height: 8px;
    padding: 0;
    overflow: hidden;
    color: transparent;
  }
}
@container (max-width: 940px) {
  .aho-list-pane {
    width: 264px;
  }
  .aho-detail {
    padding: 20px 22px 28px;
  }
}
@container (max-width: 700px) {
  .aho-dock.is-narrow-only {
    display: block;
  }
  .aho-shell {
    flex-direction: column;
  }
  .aho-head {
    flex-direction: row;
    align-items: center;
    gap: 4px;
    width: auto;
    height: 50px;
    padding: 0 8px;
    border-right: none;
    border-bottom: 1px solid var(--aho-border);
  }
  .aho-tabs {
    flex-direction: row;
  }
  .aho-title,
  .aho-tab > svg,
  .aho-tab-count,
  .aho-refresh > .aho-tab-label {
    display: none;
  }
  .aho-body > .aho-stack,
  .aho-body > .aho-page {
    padding: 14px 14px 24px;
  }
  .aho-overview,
  .aho-columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .aho-list-pane {
    flex: 1 1 auto;
    width: auto;
    border-right: none;
  }
  .aho-split.is-open > .aho-list-pane,
  .aho-split:not(.is-open) > .aho-detail {
    display: none;
  }
  .aho-detail {
    padding: 12px 14px 24px;
    gap: 18px;
  }
  .aho-btn.aho-back {
    display: inline-flex;
    align-self: flex-start;
    width: auto;
    margin: 0 0 -8px -10px;
  }
  .aho-fields .aho-field,
  .aho-fields .aho-field.is-short {
    flex: 1 1 100%;
  }
  .aho-hero {
    flex-wrap: wrap;
    gap: 14px 16px;
    padding: 16px;
  }
  .aho-hero > div {
    flex-basis: 180px;
  }
  .aho-hero h2 {
    font-size: 17px;
  }
  .aho-hero .aho-ring {
    width: 60px;
    height: 60px;
    font-size: 14px;
  }
  .aho-log {
    max-height: 50%;
  }
  .aho-log-meta {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-aho-view] *,
  [data-aho-view] *::before,
  [data-aho-view] *::after {
    animation: none !important;
    transition: none !important;
  }
  /* Still tells that something is running. */
  [data-aho-view] :is(.aho-spinner, .aho-btn.is-loading > svg) {
    animation: aho-spin 3s linear infinite !important;
  }
}
`,ya={auto:`自动选择`,github:`GitHub`,npm:`npm 官方源`,npmmirror:`npmmirror 镜像源`,"npm-config":`沿用 npm 配置`},ba={auto:`自动选择（先直连，再试镜像）`,direct:`直连 GitHub`,"gh-proxy.com":`gh-proxy.com`,"github.ednovas.xyz":`github.ednovas.xyz`,"ghfast.top":`ghfast.top`};function xa(e){let{update:t}=e.state,n=e.busy!==null||t.active!==void 0,r=t=>{e.run(`update`,`保存更新设置`,{kind:`update-settings`,settings:t})},i=t.restart?`已更新到 v${e.state.version}，重新启动后生效（正在运行 v${t.running}）`:t.available?`有新版本 v${t.latest}`:t.latest===void 0?`还没有检查过更新`:`已是最新版本`;return/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack`,children:[/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`版本`}),/* @__PURE__ */ (0,F.jsxs)(`dl`,{className:`aho-kv`,children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`当前版本`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[`v`,e.state.version]}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`状态`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:t.active===void 0?i:t.active===`check`?`正在检查更新…`:`正在安装更新…`}),/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`上次检查`}),/* @__PURE__ */ (0,F.jsx)(`dd`,{children:t.checkedAt===void 0?`无`:Tt(t.checkedAt)}),t.via===void 0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`dt`,{children:`来源`}),/* @__PURE__ */ (0,F.jsxs)(`dd`,{children:[t.via,`（`,t.verified===!0?`已通过 npm 官方签名校验`:`该来源没有提供 npm 官方签名`,`）`]})]})]}),t.error===void 0?null:/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-error`,children:t.error}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn`,disabled:n,onClick:()=>void e.run(`update`,`检查更新`,{kind:`update-check`}),children:[/* @__PURE__ */ (0,F.jsx)(We,{size:13}),`检查更新`]}),t.installable?/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n,onClick:()=>void e.run(`update`,`更新到 v${t.latest}`,{kind:`update-install`}),children:[`更新到 v`,t.latest]}):null]}),t.manual.length===0?null:/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`以下部分不能从这里更新，请在终端运行：`}),t.manual.map(e=>/* @__PURE__ */ (0,F.jsx)(`div`,{children:/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:e})},e))]})]}),t.notes.length===0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`新版本的更新日志`}),/* @__PURE__ */ (0,F.jsx)(Ea,{notes:t.notes})]}),/* @__PURE__ */ (0,F.jsx)(Ca,{settings:t.settings,disabled:n,onSave:r},`${t.settings.source} ${t.settings.mirror} ${t.settings.proxy}`),t.last===void 0?null:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-card`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`最近一次更新`}),/* @__PURE__ */ (0,F.jsxs)(`p`,{className:`aho-hint`,children:[`v`,t.last.from,` → v`,t.last.to,`，`,Tt(t.last.at)]}),/* @__PURE__ */ (0,F.jsx)(Ea,{notes:t.last.notes})]})]})}function Sa(e){let[t,n]=(0,l.useState)(!Object.hasOwn(e.names,e.value));return/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.label}),/* @__PURE__ */ (0,F.jsxs)(`select`,{className:`aho-select`,value:t?`custom`:e.value,disabled:e.disabled,onChange:t=>{let r=t.target.value===`custom`;n(r),e.onChange(r?``:t.target.value)},children:[Object.entries(e.names).map(([e,t])=>/* @__PURE__ */ (0,F.jsx)(`option`,{value:e,children:t},e)),/* @__PURE__ */ (0,F.jsx)(`option`,{value:`custom`,children:`自定义`})]})]}),t?/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:e.urlLabel}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:e.value,disabled:e.disabled,placeholder:e.placeholder,onChange:t=>e.onChange(t.target.value)})]}):null]})}function Ca(e){let{settings:t,disabled:n}=e,[r,i]=(0,l.useState)(t.source),[a,o]=(0,l.useState)(t.mirror),[s,c]=(0,l.useState)(t.proxy),u=r.trim()!==t.source||a.trim()!==t.mirror||s.trim()!==t.proxy,d=r.trim()===``||r===`github`&&a.trim()===``,f=r===`github`?`镜像由第三方运营，可能随时失效。安装包必须通过 npm 官方签名校验才会安装。`:r===`auto`?`依次尝试 npm 配置的源、npm 官方源、npmmirror 与 GitHub，不使用第三方 GitHub 镜像。`:`安装包来自所选的源，请只选择可信的源。`;return/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho-form`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{className:`aho-card-title`,children:`更新设置`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-row`,children:[/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:t.check,disabled:n,onChange:t=>e.onSave({check:t.target.checked})}),`每天检查更新`]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:t.check&&t.auto,disabled:n||!t.check,onChange:t=>e.onSave({auto:t.target.checked})}),`自动安装新版本`]}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-check`,children:[/* @__PURE__ */ (0,F.jsx)(`input`,{type:`checkbox`,checked:t.channel===`beta`,disabled:n,onChange:t=>e.onSave({channel:t.target.checked?`beta`:`stable`})}),`接收测试版`]})]}),t.channel===`beta`?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`测试版可能不稳定。取消后不会退回旧版本，会停在当前版本，直到有更新的正式版。`}):null,/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-form-grid`,children:[/* @__PURE__ */ (0,F.jsx)(Sa,{label:`更新来源`,urlLabel:`npm 源地址`,placeholder:`https://npm.example.com/`,names:ya,value:r,disabled:n,onChange:i}),r===`github`?/* @__PURE__ */ (0,F.jsx)(Sa,{label:`下载线路`,urlLabel:`镜像地址`,placeholder:`https://mirror.example.com/`,names:ba,value:a,disabled:n,onChange:o}):null]}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:f}),/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-notes`,open:t.proxy!==``,children:[/* @__PURE__ */ (0,F.jsx)(`summary`,{children:`网络代理`}),/* @__PURE__ */ (0,F.jsxs)(`label`,{className:`aho-field`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{children:`代理地址`}),/* @__PURE__ */ (0,F.jsx)(`input`,{className:`aho-input`,value:s,disabled:n,placeholder:`例如 http://127.0.0.1:7890，留空则沿用 npm 配置与环境变量`,onChange:e=>c(e.target.value)})]})]}),/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-form-actions`,children:/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,disabled:n||d||!u,onClick:()=>e.onSave({source:r,proxy:s,...a.trim()===``?{}:{mirror:a}}),children:`保存更新设置`})})]})}let wa={Added:`新增`,Changed:`变更`,Fixed:`修复`,Performance:`性能`,Removed:`移除`,Deprecated:`弃用`,Security:`安全`};function Ta(e){return e.split(/^## /m).slice(1).flatMap(e=>{let t=wa[/^\w+/.exec(e)?.[0]??``],n=e.match(/^[-*] /gm)?.length??0;return t===void 0||n===0?[]:[`${t} ${n}`]}).join(` · `)}function Ea(e){return e.notes.length===0?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`没有取得更新日志。`}):/* @__PURE__ */ (0,F.jsx)(F.Fragment,{children:e.notes.map((e,t)=>/* @__PURE__ */ (0,F.jsxs)(`details`,{className:`aho-notes`,open:t===0,children:[/* @__PURE__ */ (0,F.jsxs)(`summary`,{children:[`v`,e.version,` `,/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-hint`,children:Ta(e.text)})]}),e.text.trim()===``?/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-hint`,children:`该版本没有附带更新日志。`}):/* @__PURE__ */ (0,F.jsx)(ka,{text:e.text})]},e.version))})}function Da(e){return e.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((e,t)=>/^`.+`$/.test(e)?/* @__PURE__ */ (0,F.jsx)(`code`,{className:`aho-code`,children:e.slice(1,-1)},t):/^\*\*.+\*\*$/.test(e)?/* @__PURE__ */ (0,F.jsx)(`strong`,{children:e.slice(2,-2)},t):e)}function Oa(e){return e.reduce((e,t)=>`${e}${/[\x21-\x7e]$/.test(e)&&/^[\x21-\x7e]/.test(t)?` `:``}${t}`)}function ka(e){let t=e.text.replace(/\r/g,``).split(`
`),n=[],r=0,i=e=>{let n=[];for(;r<t.length&&e(t[r]);)n.push(t[r++]);return n};for(;r<t.length;){let e=t[r],a=r;if(e.trim()===``)r+=1;else if(/^#{1,6} /.test(e)){r+=1;let t=e.replace(/^#+ /,``);n.push(/* @__PURE__ */ (0,F.jsx)(`h3`,{children:Da(wa[t]??t)},a))}else if(e.startsWith("```")){r+=1;let e=i(e=>!e.startsWith("```"));r+=1,n.push(/* @__PURE__ */ (0,F.jsx)(`pre`,{className:`aho-pre`,children:e.join(`
`)},a))}else if(e.startsWith(`|`)){let[e=[],,...t]=i(e=>e.startsWith(`|`)).map(e=>e.replace(/^\||\|\s*$/g,``).split(`|`).map(e=>e.trim()));n.push(/* @__PURE__ */ (0,F.jsxs)(`table`,{children:[/* @__PURE__ */ (0,F.jsx)(`thead`,{children:/* @__PURE__ */ (0,F.jsx)(`tr`,{children:e.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(`th`,{children:Da(e)},t))})}),/* @__PURE__ */ (0,F.jsx)(`tbody`,{children:t.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(`tr`,{children:e.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(`td`,{children:Da(e)},t))},t))})]},a))}else if(/^\s*[-*] /.test(e)){let e=[];for(let t of i(e=>/^\s*[-*] |^\s+\S/.test(e)))/^\s*[-*] /.test(t)?e.push(t.replace(/^\s*[-*] /,``)):e.push(Oa([e.pop()??``,t.trim()]));n.push(/* @__PURE__ */ (0,F.jsx)(`ul`,{children:e.map((e,t)=>/* @__PURE__ */ (0,F.jsx)(`li`,{children:Da(e)},t))},a))}else{r+=1;let t=i(e=>e.trim()!==``&&!/^(?:#{1,6} |```|\||\s*[-*] )/.test(e));n.push(/* @__PURE__ */ (0,F.jsx)(`p`,{children:Da(Oa([e,...t].map(e=>e.replace(/^> ?/,``).trim())))},a))}}return/* @__PURE__ */ (0,F.jsx)(`div`,{className:`aho-markdown`,children:n})}let Aa=[{key:`overview`,label:`总览`,icon:ot},{key:`problems`,label:`题目`,icon:it},{key:`oj`,label:`OJ`,icon:Ze},{key:`contests`,label:`比赛`,icon:tt},{key:`templates`,label:`模板`,icon:nt},{key:`git`,label:`版本`,icon:dt},{key:`environments`,label:`环境`,icon:rt},{key:`update`,label:`更新`,icon:lt},{key:`help`,label:`帮助`,icon:et}];function ja(e,t){let n=new Map((e?.problems??[]).map(e=>[e.name,e]));return{...t,problems:(t.problems??[]).map(e=>{let t=n.get(e.name);return t!==void 0&&JSON.stringify(t)===JSON.stringify(e)?t:e})}}function Ma(){return/* @__PURE__ */ (0,F.jsx)(Na,{children:/* @__PURE__ */ (0,F.jsx)(Pa,{})})}var Na=class extends l.Component{state={error:null};static getDerivedStateFromError(e){return{error:wt(e)}}componentDidCatch(e,t){console.error(`[algohone] 面板渲染失败`,e,t.componentStack)}reset=()=>{this.setState({error:null})};render(){return this.state.error===null?this.props.children:/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho`,"data-aho-view":``,children:[/* @__PURE__ */ (0,F.jsx)(`style`,{children:va}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-fatal`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:`面板渲染出错`}),/* @__PURE__ */ (0,F.jsx)(`p`,{className:`aho-fatal-msg`,children:this.state.error}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,onClick:this.reset,children:`重试渲染`})]})]})}};function Pa(){let e=(0,l.useRef)(!0);(0,l.useEffect)(()=>()=>{e.current=!1},[]);let[t,n]=(0,l.useState)(null),r=(0,l.useRef)(0),i=(0,l.useCallback)(e=>{r.current+=1,n(t=>ja(t,e))},[]),[a,o]=(0,l.useState)(null),[s,c]=(0,l.useState)(!0),[u,d]=(0,l.useState)(`overview`),[f,p]=(0,l.useState)(null),[m,h]=(0,l.useState)(null),g=ft(),[_,v]=(0,l.useState)(null),[y,b]=(0,l.useState)(null),[x,S]=(0,l.useState)(!1),[C,w]=(0,l.useState)(null),T=(0,l.useRef)(0),E=(0,l.useCallback)(async()=>{T.current=Date.now(),r.current+=1;let t=r.current;c(!0);try{let n=await ie();if(!e.current||t!==r.current)return;n.ok?(i(n.value),o(null)):o(n.error)}catch(n){e.current&&t===r.current&&o(wt(n))}finally{e.current&&c(!1)}},[i]),D=nn(()=>void E()),ee=D.follow,O=f??(tn(D.job)?`batch`:null),k=(0,l.useCallback)(async t=>{let n=t,r=0;for(p(`publish`);e.current&&(h(mi(n)),n.status===`running`);){await new Promise(e=>setTimeout(e,1e3));let e=await ue();r=e.ok?0:r+1,e.ok&&e.value!==null?n=e.value:e.ok?n={...n,status:`failed`,message:`服务已重启，发布结果未知，请到 OJ 核对`}:r>=20&&(n={...n,status:`failed`,message:`一直连接不上服务，发布结果未知，请到 OJ 核对（${e.error}）`})}return e.current?(p(null),E(),n.status===`ok`):!1},[E]);(0,l.useEffect)(()=>{E(),ue().then(t=>{e.current&&t.ok&&t.value?.status===`running`&&k(t.value)})},[E,k]);let A=(0,l.useCallback)(async(t,n,r,a)=>{let s=`dir`in r&&r.dir!==void 0?{problem:r.dir}:{},c=[`statement-save`,`batch-stop`,`batch-view`].includes(r.kind)||/^(?:scores|people)-/.test(r.kind);p(t),h(c||r.kind.startsWith(`batch-`)?null:{title:n,tone:`running`,...s});try{let t=await ve(r);if(!e.current)return!1;if(!t.ok)return h({title:n,tone:`error`,message:t.error,...s}),!1;let l=t.value;return a?.(l),l.batch===void 0?l.job===void 0?l.picked!==void 0||l.edits!==void 0&&l.state===void 0||l.ok&&(l.preview!==void 0||l.contests!==void 0||l.comparison!==void 0||l.push!==void 0)?(h(null),l.comparison!==void 0&&E(),l.ok):(h((c||r.kind===`verify`)&&l.ok?null:{title:n,tone:l.ok?`ok`:`error`,message:l.message,command:l.command,...s}),l.state===void 0?[`build`,`verify`,`generate`].includes(r.kind)&&E():(i(l.state),o(null)),l.ok):await k(l.job):(ee(l.batch),!0)}catch(t){return e.current&&h({title:n,tone:`error`,message:wt(t),...s}),!1}finally{e.current&&p(null)}},[k,ee,E,i]);(0,l.useEffect)(()=>{if(O!==null)return;let e=()=>{document.visibilityState===`visible`&&Date.now()-T.current>3e3&&E()};return window.addEventListener(`focus`,e),document.addEventListener(`visibilitychange`,e),()=>{window.removeEventListener(`focus`,e),document.removeEventListener(`visibilitychange`,e)}},[O,E]);let j=(0,l.useCallback)(async t=>{let n=`导入 ${t.name}`;p(`import`),h({title:n,tone:`running`});let r=await P(t);if(!e.current)return;if(p(null),!r.ok){h({title:n,tone:`error`,message:r.error});return}let{ok:a,message:o,command:s,imported:c=[],state:l}=r.value;l!==void 0&&i(l),c[0]!==void 0&&v(c[0]),h({title:n,tone:a?`ok`:`error`,message:o,command:s})},[]),te=ri(t,O!==null),ne=(0,l.useMemo)(()=>({problems:t?.problems?.length??0,oj:t?.oj?.profiles?.length??0,contests:t?.contests?.length??0,git:te?.problems.filter(e=>e.changed>0).length??0,environments:new Set((t?.environments??[]).filter(Gr).map(e=>e.agent)).size}),[t,te]),re=t?.problems??[],M=re.find(e=>e.name===_)??re[0],ae=e=>{w(null),S(!1),d(e)},oe=(0,l.useCallback)(e=>{b(null),S(!1),v(e)},[]),se=(e,t=null)=>{b(t),v(e),ae(`problems`)},ce=e=>{let n=re.find(t=>t.name===e);se(e,n===void 0?null:ca(n,t?.oj?.profiles??[]))},le=()=>{w(u),d(`oj`)},de=u===`problems`&&M!==void 0&&m?.problem!==void 0&&(m.problem===M.path||m.problem===M.name),fe=m===null?null:/* @__PURE__ */ (0,F.jsx)(hi,{log:m,startExpanded:de||m.problem===void 0,onDismiss:()=>h(null)},`${de?`inline`:`bottom`} ${m.problem??``}`),pe;return pe=t===null?/* @__PURE__ */ (0,F.jsx)(Ia,{loading:s,error:a,onRetry:()=>void E()}):u===`problems`?/* @__PURE__ */ (0,F.jsx)(da,{state:t,git:te,busy:O,run:A,problem:M,view:y,onView:b,startOpen:_!==null,creating:x,onCreating:S,onSelect:oe,ticks:g,job:D.job,onDismiss:D.dismiss,onOpen:se,onImport:e=>void j(e),onConnect:le,output:de?fe:null}):u===`oj`?/* @__PURE__ */ (0,F.jsx)(xi,{state:t,busy:O,run:A,startNew:C!==null,onConnected:()=>{C!==null&&ae(C)}}):u===`contests`?/* @__PURE__ */ (0,F.jsx)(Ur,{state:t,busy:O,run:A,onConnect:le,onOpenProblem:ce}):u===`templates`?/* @__PURE__ */ (0,F.jsx)(jr,{state:t,busy:O,run:A}):u===`git`?/* @__PURE__ */ (0,F.jsx)(fi,{git:te,disabled:O!==null,run:A,onOpenProblem:e=>se(e,`git`)}):u===`environments`?/* @__PURE__ */ (0,F.jsx)(Xr,{state:t,busy:O,run:A}):u===`update`?/* @__PURE__ */ (0,F.jsx)(xa,{state:t,busy:O,run:A}):u===`help`?/* @__PURE__ */ (0,F.jsx)(pi,{state:t}):/* @__PURE__ */ (0,F.jsx)(Ri,{state:t,busy:O,run:A,onNavigate:ae,onOpenProblem:ce,onCreate:()=>{ae(`problems`),S(!0)}}),/* @__PURE__ */ (0,F.jsxs)(`section`,{className:`aho`,"data-aho-view":``,children:[/* @__PURE__ */ (0,F.jsx)(`style`,{children:va}),/* @__PURE__ */ (0,F.jsx)(Di,{state:t,onFinished:E,children:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-shell`,children:[/* @__PURE__ */ (0,F.jsxs)(`header`,{className:`aho-head`,children:[/* @__PURE__ */ (0,F.jsx)(`h1`,{className:`aho-title`,children:`算砚 AlgoHone`}),/* @__PURE__ */ (0,F.jsxs)(`nav`,{className:`aho-tabs`,"aria-label":`算砚导航`,children:[Aa.map(e=>{let n=t===null?void 0:Fa(e.key,ne),r=e.icon;return/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:e.key===u?`aho-tab is-active`:`aho-tab`,title:e.label,onClick:()=>ae(e.key),"aria-current":e.key===u?`page`:void 0,children:[/* @__PURE__ */ (0,F.jsx)(r,{size:16}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-tab-label`,children:e.label}),n===void 0?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-tab-count`,children:n}),e.key===`update`&&t?.update?.available?/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-tab-new`,children:`新`}):null]},e.key)}),/* @__PURE__ */ (0,F.jsx)(ht,{})]}),/* @__PURE__ */ (0,F.jsxs)(`button`,{type:`button`,className:s?`aho-btn ghost aho-refresh is-loading`:`aho-btn ghost aho-refresh`,title:`刷新`,"aria-label":`刷新`,onClick:()=>void E(),disabled:s,children:[/* @__PURE__ */ (0,F.jsx)(We,{size:16}),/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-tab-label`,children:`刷新`})]})]}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-main`,children:[O===null?null:/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-activity`,"aria-hidden":`true`}),/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-body`,children:[a===null?null:/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-banner is-error is-top`,role:`alert`,children:[/* @__PURE__ */ (0,F.jsxs)(`span`,{children:[`刷新失败：`,a]}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn`,onClick:()=>void E(),children:`重试`})]}),pe]}),de?null:fe,t===null||D.job===null||u===`problems`&&t.batchView===`page`?null:/* @__PURE__ */ (0,F.jsx)(Tn,{job:D.job,state:t,disabled:O!==null,run:A,onDismiss:D.dismiss,onOpenProblem:se})]})]})})]})}function Fa(e,t){if(e===`problems`)return t.problems;if(e===`oj`)return t.oj;if(e===`contests`)return t.contests;if(e===`git`)return t.git===0?void 0:t.git;if(e===`environments`)return t.environments}function Ia(e){return e.loading?/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-stack aho-skeleton`,role:`status`,children:[/* @__PURE__ */ (0,F.jsx)(`span`,{className:`aho-sr`,children:`正在读取工作台状态…`}),/* @__PURE__ */ (0,F.jsx)(`span`,{}),/* @__PURE__ */ (0,F.jsxs)(`div`,{children:[/* @__PURE__ */ (0,F.jsx)(`span`,{}),/* @__PURE__ */ (0,F.jsx)(`span`,{})]})]}):/* @__PURE__ */ (0,F.jsxs)(`div`,{className:`aho-placeholder`,children:[/* @__PURE__ */ (0,F.jsx)(`h2`,{children:e.error===null?`无法读取工作台状态`:`读取工作台状态失败`}),/* @__PURE__ */ (0,F.jsx)(`p`,{children:e.error??`服务没有返回状态。请确认它仍在运行，且与面板版本一致。`}),/* @__PURE__ */ (0,F.jsx)(`button`,{type:`button`,className:`aho-btn primary`,onClick:e.onRetry,children:`重试`})]})}(0,u.createRoot)(document.getElementById(`root`)).render(/* @__PURE__ */ (0,F.jsxs)(F.Fragment,{children:[/* @__PURE__ */ (0,F.jsx)(`style`,{children:`
:root {
  color-scheme: light dark;
  --dsw-alias-bg-base: light-dark(#ffffff, #14171d);
  --dsw-alias-label-primary: light-dark(#1a2233, #e8ecf3);
  --dsw-alias-label-secondary: light-dark(#566074, #a3adbf);
  --dsw-alias-label-tertiary: light-dark(#6b7588, #8590a4);
  --dsw-alias-label-danger: light-dark(#c52f41, #f27d8a);
  --dsw-alias-label-warning: light-dark(#a15c00, #e6a549);
  --dsw-alias-detail-success: light-dark(#13824f, #43c388);
}
html, body, #root { height: 100%; margin: 0; }
`}),/* @__PURE__ */ (0,F.jsx)(Ma,{})]}))})();