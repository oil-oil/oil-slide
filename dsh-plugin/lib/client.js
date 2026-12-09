window.__ModuleLoader__.load({
	id: "dsh-oil-slide",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let react = require("react");
		react = __toESM(react, 1);
		let react_jsx_runtime = require("react/jsx-runtime");
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/util.js
		function getEnumValues(entries) {
			const numericValues = Object.values(entries).filter((v) => typeof v === "number");
			return Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
		}
		function joinValues(array, separator = "|") {
			return array.map((val) => stringifyPrimitive(val)).join(separator);
		}
		function jsonStringifyReplacer(_, value) {
			if (typeof value === "bigint") return value.toString();
			return value;
		}
		var Cached = class {
			constructor(getter) {
				this._getter = getter;
				this._value = void 0;
			}
			get value() {
				const getter = this._getter;
				if (getter !== void 0) {
					this._value = getter();
					this._getter = void 0;
				}
				return this._value;
			}
		};
		function cached(getter) {
			return new Cached(getter);
		}
		function nullish(input) {
			return input === null || input === void 0;
		}
		function cleanRegex(source) {
			const start = source.startsWith("^") ? 1 : 0;
			const end = source.endsWith("$") ? source.length - 1 : source.length;
			return source.slice(start, end);
		}
		function floatSafeRemainder(val, step) {
			const ratio = val / step;
			const roundedRatio = Math.round(ratio);
			const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
			if (Math.abs(ratio - roundedRatio) < tolerance) return 0;
			return ratio - roundedRatio;
		}
		function assignProp(target, prop, value) {
			Object.defineProperty(target, prop, {
				value,
				writable: true,
				enumerable: true,
				configurable: true
			});
		}
		/**
		* Whichever object a def's `shape` currently answers from: the one the caller passed until the first read, the frozen copy after it.
		*
		* Its keys and descriptors read without invoking anything, which is what lets a discriminated union check its discriminator, and the cycle walk read a shape, without resolving a getter that references the schema being constructed. A def that answers `shape` from an accessor of its own has none.
		*/
		function rawShape(def) {
			const desc = Object.getOwnPropertyDescriptor(def, "shape");
			return desc?.get ? desc.get.raw : desc?.value;
		}
		function sourceShape(schema) {
			return rawShape(schema._zod.def) ?? schema._zod.def.shape;
		}
		function deferProp(target, key, getter) {
			Object.defineProperty(target, key, {
				get() {
					const value = getter();
					assignProp(this, key, value);
					return value;
				},
				enumerable: true,
				configurable: true
			});
		}
		function putProp(target, key, value) {
			if (key in target) assignProp(target, key, value);
			else target[key] = value;
		}
		/**
		* Copies `keys` of `source`'s shape onto `target`, each value passed through `wrap`.
		*
		* A key the source has resolved is copied through now, so the derived shape states it outright and nothing has to resolve it to learn what it holds. A key the source still defers stays deferred, and reads back through the source's own `shape`, so it resolves once and both shapes get that one schema.
		*/
		function mirrorShape(target, source, keys, wrap) {
			const raw = sourceShape(source);
			for (const key of keys) {
				const desc = Object.getOwnPropertyDescriptor(raw, key);
				if (!desc.enumerable) continue;
				if (desc.get) deferProp(target, key, () => {
					const value = source._zod.def.shape[key];
					return wrap ? wrap(value, key) : value;
				});
				else putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
			}
		}
		function mirrorProps(target, source) {
			for (const key of Reflect.ownKeys(source)) {
				const desc = Object.getOwnPropertyDescriptor(source, key);
				if (!desc.enumerable) continue;
				if (desc.get) deferProp(target, key, () => source[key]);
				else putProp(target, key, desc.value);
			}
		}
		function mergeDefs(...defs) {
			const mergedDescriptors = {};
			for (const def of defs) {
				const descriptors = Object.getOwnPropertyDescriptors(def);
				Object.assign(mergedDescriptors, descriptors);
			}
			return Object.defineProperties({}, mergedDescriptors);
		}
		function esc(str) {
			return JSON.stringify(str);
		}
		function slugify(input) {
			return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
		}
		const captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
		function isObject(data) {
			return typeof data === "object" && data !== null && !Array.isArray(data);
		}
		const allowsEval = /* @__PURE__*/ cached(() => {
			if (globalConfig.jitless) return false;
			if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) return false;
			try {
				new Function("");
				return true;
			} catch (_) {
				return false;
			}
		});
		function isPlainObject(o) {
			if (isObject(o) === false) return false;
			const ctor = o.constructor;
			if (ctor === void 0) return true;
			if (typeof ctor !== "function") return true;
			const prot = ctor.prototype;
			if (isObject(prot) === false) return false;
			if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) return false;
			return true;
		}
		function shallowClone(o) {
			if (isPlainObject(o)) return { ...o };
			if (Array.isArray(o)) return [...o];
			if (o instanceof Map) return new Map(o);
			if (o instanceof Set) return new Set(o);
			return o;
		}
		const propertyKeyTypes = /* @__PURE__*/ new Set([
			"string",
			"number",
			"symbol"
		]);
		function escapeRegex(str) {
			return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
		}
		function clone(inst, def, params) {
			const cl = new inst._zod.constr(def ?? inst._zod.def);
			if (!def || params?.parent) cl._zod.parent = inst;
			return cl;
		}
		function normalizeParams(_params) {
			const params = _params;
			if (!params) return {};
			if (typeof params === "string") return { error: () => params };
			if (params?.message !== void 0) {
				if (params?.error !== void 0) throw new Error("Cannot specify both `message` and `error` params");
				params.error = params.message;
			}
			delete params.message;
			if (typeof params.error === "string") return {
				...params,
				error: () => params.error
			};
			return params;
		}
		function stringifyPrimitive(value) {
			if (typeof value === "bigint") return value.toString() + "n";
			if (typeof value === "string") return `"${value}"`;
			return `${value}`;
		}
		function optionalKeys(shape) {
			return Object.keys(shape).filter((k) => {
				return shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional";
			});
		}
		const NUMBER_FORMAT_RANGES = /*@__PURE__*/ (() => ({
			safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
			int32: [-2147483648, 2147483647],
			uint32: [0, 4294967295],
			float32: [-34028234663852886e22, 34028234663852886e22],
			float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
		}))();
		const BIGINT_FORMAT_RANGES = {
			int64: [/* @__PURE__*/ BigInt("-9223372036854775808"), /* @__PURE__*/ BigInt("9223372036854775807")],
			uint64: [/* @__PURE__*/ BigInt(0), /* @__PURE__*/ BigInt("18446744073709551615")]
		};
		function pick(schema, mask) {
			const currDef = schema._zod.def;
			const checks = currDef.checks;
			if (checks && checks.length > 0) throw new Error(".pick() cannot be used on object schemas containing refinements");
			const newShape = {};
			mirrorShape(newShape, schema, maskedKeys(schema, mask));
			return clone(schema, mergeDefs(currDef, {
				shape: newShape,
				checks: []
			}));
		}
		function maskedKeys(schema, mask) {
			const raw = sourceShape(schema);
			const keys = [];
			for (const key of Reflect.ownKeys(mask)) {
				if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) throw new Error(`Unrecognized key: "${String(key)}"`);
				if (mask[key]) keys.push(key);
			}
			return keys;
		}
		function omit(schema, mask) {
			const currDef = schema._zod.def;
			const checks = currDef.checks;
			if (checks && checks.length > 0) throw new Error(".omit() cannot be used on object schemas containing refinements");
			const omitted = new Set(maskedKeys(schema, mask));
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
			return clone(schema, mergeDefs(currDef, {
				shape: newShape,
				checks: []
			}));
		}
		function extend(schema, shape) {
			if (!isPlainObject(shape)) throw new Error("Invalid input to extend: expected a plain object");
			const checks = schema._zod.def.checks;
			if (checks && checks.length > 0) {
				const existingShape = sourceShape(schema);
				for (const key of Reflect.ownKeys(shape)) if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
			}
			return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
		}
		function extended(schema, shape) {
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
			mirrorProps(newShape, shape);
			return newShape;
		}
		function safeExtend(schema, shape) {
			if (!isPlainObject(shape)) throw new Error("Invalid input to safeExtend: expected a plain object");
			return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
		}
		function merge(a, b) {
			if (!b?._zod?.def) throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
			if (a._zod.def.checks?.length) throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
			const newShape = {};
			mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
			mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
			return clone(a, mergeDefs(a._zod.def, {
				shape: newShape,
				get catchall() {
					return b._zod.def.catchall;
				},
				checks: b._zod.def.checks ?? []
			}));
		}
		function partial(Class, schema, mask, name = "partial") {
			const checks = schema._zod.def.checks;
			if (checks && checks.length > 0) throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
			const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({
				type: "optional",
				innerType: value
			})));
			return clone(schema, mergeDefs(schema._zod.def, {
				shape: newShape,
				checks: []
			}));
		}
		function required(Class, schema, mask) {
			const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
			const newShape = {};
			mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class({
				type: "nonoptional",
				innerType: value
			}));
			return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
		}
		function aborted(x, startIndex = 0) {
			if (x.aborted === true) return true;
			for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue !== true) return true;
			return false;
		}
		function explicitlyAborted(x, startIndex = 0) {
			if (x.aborted === true) return true;
			for (let i = startIndex; i < x.issues.length; i++) if (x.issues[i]?.continue === false) return true;
			return false;
		}
		function prefixIssues(path, issues) {
			return issues.map((iss) => {
				var _a;
				(_a = iss).path ?? (_a.path = []);
				iss.path.unshift(path);
				return iss;
			});
		}
		function unwrapMessage(message) {
			return typeof message === "string" ? message : message?.message;
		}
		/** The leading size checks of `defChecks` that set an upper bound, each paired with it. */
		function sizeCaps(defChecks) {
			const caps = [];
			for (const ch of defChecks ?? []) {
				const d = ch._zod.def;
				if (!/_(length|size)$|_equals$/.test(d.check)) break;
				const max = d.maximum ?? d.length ?? d.size;
				if (max >= 0) caps.push([max, ch]);
			}
			return caps;
		}
		function attachSchema(issues, start, inst) {
			var _a;
			for (let i = start; i < issues.length; i++) (_a = issues[i]).schema ?? (_a.schema = inst);
		}
		function finalizeIssue(iss, ctx, config) {
			var _a;
			const traits = iss.inst?._zod?.traits;
			if (traits?.has("$ZodType")) {
				if (traits.has("$ZodCheck")) (_a = iss).schema ?? (_a.schema = iss.inst);
				else iss.schema = iss.inst;
			}
			const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0;
			const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
			const full = {};
			for (const k of Object.keys(iss)) {
				if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__") continue;
				full[k] = iss[k];
			}
			full.path ?? (full.path = []);
			full.message = message;
			if (ctx?.reportInput) full.input = iss.input;
			return full;
		}
		const highSurrogate = /[\uD800-\uDBFF]/;
		function codePointLength(str) {
			const units = str.length;
			if (!highSurrogate.test(str)) return units;
			let count = units;
			for (let i = 0; i < units - 1; i++) if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
				count--;
				i++;
			}
			return count;
		}
		function getLengthableOrigin(input) {
			if (Array.isArray(input)) return "array";
			if (typeof input === "string") return "string";
			return "unknown";
		}
		function parsedType(data) {
			const t = typeof data;
			switch (t) {
				case "number": return Number.isNaN(data) ? "nan" : "number";
				case "object": {
					if (data === null) return "null";
					if (Array.isArray(data)) return "array";
					const obj = data;
					if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) return obj.constructor.name;
				}
			}
			return t;
		}
		function issue(...args) {
			const [iss, input, inst] = args;
			if (typeof iss === "string") return {
				message: iss,
				code: "custom",
				input,
				inst
			};
			return { ...iss };
		}
		/**
		* Installs a trait's members on its prototype. Each value builds that member for the instance on first read; the built value shadows the accessor as an own property, so a detached `const { parse } = schema` keeps working.
		*
		* Call this from a `proto` initializer, which runs once per prototype — never per instance.
		*/
		function members(proto, table) {
			for (const key in table) {
				const desc = Object.getOwnPropertyDescriptor(table, key);
				if (desc.get) Object.defineProperty(proto, key, {
					...desc,
					enumerable: false
				});
				else defineBound(proto, key, desc.value);
			}
		}
		/** Shadows a prototype member with an own value, so a getter that builds from the instance runs once. */
		function own(inst, key, value, enumerable = true) {
			Object.defineProperty(inst, key, {
				configurable: true,
				writable: true,
				enumerable,
				value
			});
			return value;
		}
		/** Like {@link own}, for a member that was never an own data property and has to stay out of `Object.keys`. */
		function hide(inst, key, value) {
			return own(inst, key, value, false);
		}
		/** Adds members a table derives from the instance: each builds on first read and shadows as own data, and assignment shadows the same way, as when these were own properties. */
		/* @__NO_SIDE_EFFECTS__ */
		function derived(computes, table) {
			for (const key in computes) {
				const compute = computes[key];
				Object.defineProperty(table, key, {
					configurable: true,
					enumerable: true,
					get() {
						return own(this, key, compute(this));
					},
					set(value) {
						own(this, key, value);
					}
				});
			}
			return table;
		}
		function defineBound(proto, key, fn) {
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					return this == null ? fn : own(this, key, fn.bind(this));
				},
				set(value) {
					own(this, key, value);
				}
			});
		}
		/** Returns the prototype to install on, or `undefined` if this group is already installed on it. */
		function claim(inst, sentinel) {
			const proto = Object.getPrototypeOf(inst);
			return sentinel in proto ? void 0 : proto;
		}
		let installing;
		let broke = false;
		const breaker = {
			configurable: true,
			get() {
				broke = true;
			}
		};
		/**
		* Installs a lazily-derived internal on the `_zod` prototype of `inst`'s
		* constructor, computed from the internals object itself and cached there on
		* first read. One accessor per constructor rather than one per instance.
		*/
		function defineLazyInternal(inst, key, compute) {
			const proto = Object.getPrototypeOf(inst._zod);
			if (key in proto && installing !== inst._zod) {
				installing = void 0;
				return;
			}
			installing = inst._zod;
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					Object.defineProperty(this, key, breaker);
					const outer = broke;
					broke = false;
					try {
						const value = compute(this);
						if (broke) delete this[key];
						else Object.defineProperty(this, key, {
							configurable: true,
							writable: true,
							value
						});
						broke = broke || outer;
						return value;
					} catch (err) {
						delete this[key];
						broke = broke || outer;
						throw err;
					}
				},
				set(value) {
					Object.defineProperty(this, key, {
						configurable: true,
						writable: true,
						value
					});
				}
			});
		}
		/**
		* Installs `key` on `inst`'s prototype, computed by `make` on first read and cached there as an own
		* data property. One accessor per constructor rather than one per instance, because an own accessor
		* puts every instance after the first into v8 dictionary mode. The key doubles as the sentinel.
		*/
		function installLazyProp(inst, key, make, enumerable) {
			const proto = claim(inst, key);
			if (!proto) return;
			Object.defineProperty(proto, key, {
				configurable: true,
				get() {
					const desc = {
						configurable: true,
						writable: true,
						enumerable,
						value: void 0
					};
					Object.defineProperty(this, key, desc);
					desc.value = make(this);
					Object.defineProperty(this, key, desc);
					return desc.value;
				},
				set(value) {
					Object.defineProperty(this, key, {
						configurable: true,
						writable: true,
						enumerable,
						value
					});
				}
			});
		}
		/** Marks the thunk `_catch` synthesises for a constant catch value. `Function.length` cannot tell that thunk from a user callback — rest and defaulted parameters both report arity 0 — and a user callback reads `ctx.error`, whose issues only finalize correctly against the caller's per-parse error map. Provenance can say what arity cannot. A plain string key rather than `Symbol.for`, whose call at module scope no bundler can prove pure — the same shape that anchored `urlCanParse` into every build. */
		const CONSTANT_CATCH = "~constantCatch";
		/** Wraps a constant catch value in a thunk tagged with {@link CONSTANT_CATCH}. */
		function constantCatch(value) {
			const fn = () => value;
			fn[CONSTANT_CATCH] = true;
			return fn;
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/core.js
		var _a$1;
		const _zodDesc = {
			value: void 0,
			enumerable: false
		};
		let _E = "captureStackTrace" in Error ? Error : null;
		function newError(Definition) {
			const E = _E;
			if (E) {
				const saved = E.stackTraceLimit;
				if (typeof saved === "number") {
					try {
						E.stackTraceLimit = 0;
					} catch {
						_E = null;
						return new Definition();
					}
					try {
						return new Definition();
					} finally {
						E.stackTraceLimit = saved;
					}
				}
			}
			return new Definition();
		}
		/* @__NO_SIDE_EFFECTS__ */
		function $constructor(name, initializer, proto, params) {
			const zodProto = {};
			function Internals(def) {
				this.def = def;
				this.constr = _;
				this.traits = /* @__PURE__ */ new Set();
			}
			Internals.prototype = zodProto;
			const protoMembers = proto;
			const initialized = protoMembers && /* @__PURE__ */ new WeakSet();
			function init(inst, def) {
				if (!inst._zod) {
					_zodDesc.value = new Internals(def);
					try {
						Object.defineProperty(inst, "_zod", _zodDesc);
					} finally {
						_zodDesc.value = void 0;
					}
				} else if (inst._zod.traits.has(name)) return;
				inst._zod.traits.add(name);
				initializer(inst, def);
				if (initialized) {
					const own = Object.getPrototypeOf(inst);
					const ctorProto = inst._zod.constr.prototype;
					let up = own;
					while (up && up !== ctorProto) up = Object.getPrototypeOf(up);
					const target = up ?? own;
					if (!initialized.has(target)) {
						initialized.add(target);
						members(target, protoMembers);
					}
				}
				const proto = _.prototype;
				for (const k in proto) {
					if (!Object.prototype.hasOwnProperty.call(proto, k)) continue;
					if (!(k in inst)) inst[k] = proto[k].bind(inst);
				}
			}
			const Parent = params?.Parent ?? Object;
			class Definition extends Parent {}
			Object.defineProperty(Definition, "name", { value: name });
			function _(def) {
				const inst = params?.Parent ? newError(Definition) : this;
				init(inst, def);
				const deferred = inst._zod.deferred;
				if (deferred) {
					for (const fn of deferred) fn();
					inst._zod.deferred = void 0;
				}
				const pp = globalThis.__zod_globalConfig?.postProcessor;
				if (pp) pp(inst);
				return inst;
			}
			Object.defineProperty(_, "init", { value: init });
			Object.defineProperty(_, Symbol.hasInstance, { value: (inst) => {
				if (params?.Parent && inst instanceof params.Parent) return true;
				return inst?._zod?.traits?.has(name);
			} });
			Object.defineProperty(_, "name", { value: name });
			return _;
		}
		var $ZodAsyncError = class extends Error {
			constructor() {
				super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
			}
		};
		var $ZodEncodeError = class extends Error {
			constructor(name) {
				super(`Encountered unidirectional transform during encode: ${name}`);
				this.name = "ZodEncodeError";
			}
		};
		(_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
		const globalConfig = globalThis.__zod_globalConfig;
		function config(newConfig) {
			if (newConfig) Object.assign(globalConfig, newConfig);
			return globalConfig;
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/errors.js
		function _getMessage() {
			const internals = this._zod;
			internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
			return internals.message;
		}
		function _setMessage(value) {
			this._zod.message = value;
		}
		const _messageDesc = {
			get: _getMessage,
			set: _setMessage,
			enumerable: true,
			configurable: true
		};
		const _issuesDesc = {
			value: void 0,
			enumerable: false
		};
		const _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
		const initializer$1 = (inst, def) => {
			inst.name = "$ZodError";
			_issuesDesc.value = def;
			Object.defineProperty(inst, "issues", _issuesDesc);
			_issuesDesc.value = void 0;
			Object.defineProperty(inst, "message", _messageDesc);
			const proto = Object.getPrototypeOf(inst);
			if (!_installedToString.has(proto)) {
				_installedToString.add(proto);
				Object.defineProperty(proto, "toString", {
					configurable: true,
					enumerable: false,
					get() {
						const value = () => this.message;
						Object.defineProperty(this, "toString", {
							value,
							configurable: true,
							writable: true
						});
						return value;
					},
					set(value) {
						Object.defineProperty(this, "toString", {
							value,
							configurable: true,
							writable: true
						});
					}
				});
			}
		};
		const $ZodError = /* @__PURE__ */ $constructor("$ZodError", initializer$1);
		/** Get-or-create `obj[key]` as an own data property. A path segment naming an inherited member
		* ("toString", "constructor") would otherwise read through to the prototype, and assigning
		* "__proto__" would hit the setter instead of creating a key. */
		function node(obj, key, make) {
			if (!Object.prototype.hasOwnProperty.call(obj, key)) {
				if (key === "__proto__") Object.defineProperty(obj, key, {
					value: make(),
					writable: true,
					enumerable: true,
					configurable: true
				});
				else obj[key] = make();
			}
			return obj[key];
		}
		function flattenError(error, mapper = (issue) => issue.message) {
			const fieldErrors = {};
			const formErrors = [];
			for (const sub of error.issues) if (sub.path.length > 0) node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
			else formErrors.push(mapper(sub));
			return {
				formErrors,
				fieldErrors
			};
		}
		function formatError(error, mapper = (issue) => issue.message) {
			const fieldErrors = { _errors: [] };
			const processError = (error, path = []) => {
				for (const issue of error.issues) if (issue.code === "invalid_union" && issue.errors.length) issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
				else if (issue.code === "invalid_key") processError({ issues: issue.issues }, [...path, ...issue.path]);
				else if (issue.code === "invalid_element") processError({ issues: issue.issues }, [...path, ...issue.path]);
				else {
					const fullpath = [...path, ...issue.path];
					if (fullpath.length === 0) fieldErrors._errors.push(mapper(issue));
					else {
						let curr = fieldErrors;
						let i = 0;
						while (i < fullpath.length) {
							const el = fullpath[i];
							const terminal = i === fullpath.length - 1;
							if (el === "_errors") {
								if (terminal) curr._errors.push(mapper(issue));
								i++;
								continue;
							}
							if (!Object.prototype.hasOwnProperty.call(curr, el)) Object.defineProperty(curr, el, {
								value: { _errors: [] },
								enumerable: true,
								writable: true,
								configurable: true
							});
							const node = curr[el];
							if (terminal) node._errors.push(mapper(issue));
							curr = node;
							i++;
						}
					}
				}
			};
			processError(error);
			return fieldErrors;
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/parse.js
		function finalizeParams(callee, params) {
			return {
				callee: params?.callee ?? callee,
				Err: params?.Err
			};
		}
		const _parse = (_Err) => {
			const fn = (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					async: false
				} : { async: false };
				const result = schema._zod.run({
					value,
					issues: []
				}, ctx);
				if (result instanceof Promise) throw new $ZodAsyncError();
				if (result.issues.length) {
					const e = new ((_params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
					captureStackTrace(e, _params?.callee ?? fn);
					throw e;
				}
				return result.value;
			};
			return fn;
		};
		const _parseAsync = (_Err) => {
			const fn = async (schema, value, _ctx, params) => {
				const ctx = _ctx ? {
					..._ctx,
					async: true
				} : { async: true };
				let result = schema._zod.run({
					value,
					issues: []
				}, ctx);
				if (result instanceof Promise) result = await result;
				if (result.issues.length) {
					const e = new ((params?.Err) ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
					captureStackTrace(e, params?.callee ?? fn);
					throw e;
				}
				return result.value;
			};
			return fn;
		};
		const _safeParse = (_Err) => (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: false
			} : { async: false };
			const result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) throw new $ZodAsyncError();
			return result.issues.length ? failure(_Err, result.issues, ctx) : {
				success: true,
				data: result.value
			};
		};
		function failure(Err, issues, ctx) {
			let error;
			return {
				success: false,
				get error() {
					if (!error) {
						error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
						issues = void 0;
						ctx = void 0;
					}
					return error;
				},
				set error(e) {
					error = e;
					issues = void 0;
					ctx = void 0;
				}
			};
		}
		const _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: true
			} : { async: true };
			let result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) result = await result;
			return result.issues.length ? failure(_Err, result.issues, ctx) : {
				success: true,
				data: result.value
			};
		};
		const COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
		const COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
		const validate = ((schema, value, _ctx) => {
			const validator = schema._zod.bag.validator;
			if (validator !== void 0) {
				if (validator(value) !== COMPILE_INVALID) return true;
				if (validator.definite === true && _ctx === void 0) return false;
			}
			return validateFallback(schema, value, _ctx);
		});
		function validateFallback(schema, value, _ctx) {
			const ctx = _ctx ? {
				..._ctx,
				async: false,
				abortEarly: true
			} : {
				async: false,
				abortEarly: true
			};
			const fallbackRun = schema._zod.bag.fallbackRun;
			let result;
			if (fallbackRun) {
				ctx[COMPILE_FALLBACK] = true;
				result = fallbackRun({
					value,
					issues: []
				}, ctx);
			} else result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) throw new $ZodAsyncError();
			return result.issues.length === 0;
		}
		const validateAsync$1 = async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				async: true,
				abortEarly: true
			} : {
				async: true,
				abortEarly: true
			};
			let result = schema._zod.run({
				value,
				issues: []
			}, ctx);
			if (result instanceof Promise) result = await result;
			return result.issues.length === 0;
		};
		const _encode = (_Err) => {
			const parse = _parse(_Err);
			const fn = (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					direction: "backward"
				} : { direction: "backward" };
				return parse(schema, value, ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _decode = (_Err) => {
			const parse = _parse(_Err);
			const fn = (schema, value, _ctx, _params) => {
				return parse(schema, value, _ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _encodeAsync = (_Err) => {
			const parseAsync = _parseAsync(_Err);
			const fn = async (schema, value, _ctx, _params) => {
				const ctx = _ctx ? {
					..._ctx,
					direction: "backward"
				} : { direction: "backward" };
				return await parseAsync(schema, value, ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _decodeAsync = (_Err) => {
			const parseAsync = _parseAsync(_Err);
			const fn = async (schema, value, _ctx, _params) => {
				return await parseAsync(schema, value, _ctx, finalizeParams(fn, _params));
			};
			return fn;
		};
		const _safeEncode = (_Err) => (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				direction: "backward"
			} : { direction: "backward" };
			return _safeParse(_Err)(schema, value, ctx);
		};
		const _safeDecode = (_Err) => (schema, value, _ctx) => {
			return _safeParse(_Err)(schema, value, _ctx);
		};
		const _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
			const ctx = _ctx ? {
				..._ctx,
				direction: "backward"
			} : { direction: "backward" };
			return _safeParseAsync(_Err)(schema, value, ctx);
		};
		const _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
			return _safeParseAsync(_Err)(schema, value, _ctx);
		};
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/regexes.js
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link cuid2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const cuid = /^[cC][0-9a-z]{6,}$/;
		const cuid2 = /^[0-9a-z]+$/;
		const ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
		const xid = /^[0-9a-vA-V]{20}$/;
		const ksuid = /^[A-Za-z0-9]{27}$/;
		const nanoid = /^[a-zA-Z0-9_-]{21}$/;
		function nanoidOfLength(length) {
			return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
		}
		/** ISO 8601-1 duration regex. Does not support the 8601-2 extensions like negative durations or fractional/negative components. */
		const duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
		/** A regex for any UUID-like identifier: 8-4-4-4-12 hex pattern */
		const guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
		/** Returns a regex for validating an RFC 9562/4122 UUID.
		*
		* @param version Optionally specify a version 1-8. If no version is specified, all versions are supported. */
		const uuid = (version) => {
			if (!version) return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
			return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
		};
		/** Practical email validation */
		const email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
		const _emoji$1 = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
		function emoji() {
			return new RegExp(_emoji$1, "u");
		}
		const ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
		const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
		const cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
		const cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
		const base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
		const base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
		const httpProtocol = /^https?$/;
		const e164 = /^\+[1-9]\d{6,14}$/;
		const dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
		/** Anchors a pattern source. The interpolation lives here rather than at the call site because
		* esbuild will not drop a `@__PURE__` call whose own argument interpolates a variable, but it
		* will drop `anchor(dateSource)`. Keeping it inline pinned `date` into every bundle. */
		function anchor(source) {
			return new RegExp(`^${source}$`);
		}
		const date = /*@__PURE__*/ anchor(dateSource);
		function timeSource(args) {
			const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
			return typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
		}
		function time(args) {
			return new RegExp(`^${timeSource(args)}$`);
		}
		function datetime(args) {
			const opts = ["Z"];
			if (args.offset) opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
			const qualified = `${timeSource({
				precision: args.precision,
				seconds: true
			})}(?:${opts.join("|")})`;
			const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
			return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
		}
		const anyString = /^[\s\S]{0,}$/;
		const number$1 = /^-?\d+(?:\.\d+)?$/;
		const boolean$1 = /^(?:true|false)$/i;
		const lowercase = /^[^A-Z]*$/;
		const uppercase = /^[^a-z]*$/;
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/checks.js
		const $ZodCheck = /*@__PURE__*/ $constructor("$ZodCheck", (inst, def) => {
			var _a;
			inst._zod ?? (inst._zod = {});
			inst._zod.def = def;
			(_a = inst._zod).onattach ?? (_a.onattach = []);
		});
		/** Default `when` for length-based checks: run only on non-nullish values with a `length`. */
		const _whenHasLength = (payload) => {
			const val = payload.value;
			return !nullish(val) && val.length !== void 0;
		};
		const numericOriginMap = {
			number: "number",
			bigint: "bigint",
			object: "date"
		};
		const $ZodCheckLessThan = /*@__PURE__*/ $constructor("$ZodCheckLessThan", (inst, def) => {
			$ZodCheck.init(inst, def);
			const origin = numericOriginMap[typeof def.value];
			inst._zod.check = (payload) => {
				if (def.inclusive ? payload.value <= def.value : payload.value < def.value) return;
				payload.issues.push({
					origin: numericOriginMap[typeof payload.value] ?? origin,
					code: "too_big",
					maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
					input: payload.value,
					inclusive: def.inclusive,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckGreaterThan = /*@__PURE__*/ $constructor("$ZodCheckGreaterThan", (inst, def) => {
			$ZodCheck.init(inst, def);
			const origin = numericOriginMap[typeof def.value];
			inst._zod.check = (payload) => {
				if (def.inclusive ? payload.value >= def.value : payload.value > def.value) return;
				payload.issues.push({
					origin: numericOriginMap[typeof payload.value] ?? origin,
					code: "too_small",
					minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
					input: payload.value,
					inclusive: def.inclusive,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMultipleOf = /*@__PURE__*/ $constructor("$ZodCheckMultipleOf", (inst, def) => {
			$ZodCheck.init(inst, def);
			inst._zod.check = (payload) => {
				if (typeof payload.value !== typeof def.value) throw new Error("Cannot mix number and bigint in multiple_of check.");
				if (typeof payload.value === "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0) return;
				payload.issues.push({
					origin: typeof payload.value,
					code: "not_multiple_of",
					divisor: def.value,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckNumberFormat = /*@__PURE__*/ $constructor("$ZodCheckNumberFormat", (inst, def) => {
			$ZodCheck.init(inst, def);
			def.format = def.format || "float64";
			const isInt = def.format?.includes("int");
			const origin = isInt ? "int" : "number";
			const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
			inst._zod.check = (payload) => {
				const input = payload.value;
				if (isInt) {
					if (!Number.isInteger(input)) {
						payload.issues.push({
							expected: origin,
							format: def.format,
							code: "invalid_type",
							continue: false,
							input,
							inst
						});
						return;
					}
					if (!Number.isSafeInteger(input)) {
						if (input > 0) payload.issues.push({
							input,
							code: "too_big",
							maximum: Number.MAX_SAFE_INTEGER,
							note: "Integers must be within the safe integer range.",
							inst,
							origin,
							inclusive: true,
							continue: !def.abort
						});
						else payload.issues.push({
							input,
							code: "too_small",
							minimum: Number.MIN_SAFE_INTEGER,
							note: "Integers must be within the safe integer range.",
							inst,
							origin,
							inclusive: true,
							continue: !def.abort
						});
						return;
					}
				}
				if (input < minimum) payload.issues.push({
					origin: "number",
					input,
					code: "too_small",
					minimum,
					inclusive: true,
					inst,
					continue: !def.abort
				});
				if (input > maximum) payload.issues.push({
					origin: "number",
					input,
					code: "too_big",
					maximum,
					inclusive: true,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMaxLength = /*@__PURE__*/ $constructor("$ZodCheckMaxLength", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				if ((typeof input === "string" && units > def.maximum ? codePointLength(input) : units) <= def.maximum) return;
				const origin = getLengthableOrigin(input);
				payload.issues.push({
					origin,
					code: "too_big",
					maximum: def.maximum,
					inclusive: true,
					input,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckMinLength = /*@__PURE__*/ $constructor("$ZodCheckMinLength", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				if ((typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units) >= def.minimum) return;
				const origin = getLengthableOrigin(input);
				payload.issues.push({
					origin,
					code: "too_small",
					minimum: def.minimum,
					inclusive: true,
					input,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckLengthEquals = /*@__PURE__*/ $constructor("$ZodCheckLengthEquals", (inst, def) => {
			var _a;
			$ZodCheck.init(inst, def);
			(_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
			inst._zod.check = (payload) => {
				const input = payload.value;
				const units = input.length;
				const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
				if (length === def.length) return;
				const origin = getLengthableOrigin(input);
				const tooBig = length > def.length;
				payload.issues.push({
					origin,
					...tooBig ? {
						code: "too_big",
						maximum: def.length
					} : {
						code: "too_small",
						minimum: def.length
					},
					inclusive: true,
					exact: true,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckStringFormat = /*@__PURE__*/ $constructor("$ZodCheckStringFormat", (inst, def) => {
			var _a, _b;
			$ZodCheck.init(inst, def);
			if (def.pattern) (_a = inst._zod).check ?? (_a.check = (payload) => {
				def.pattern.lastIndex = 0;
				if (def.pattern.test(payload.value)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: def.format,
					input: payload.value,
					...def.pattern ? { pattern: def.pattern.toString() } : {},
					inst,
					continue: !def.abort
				});
			});
			else (_b = inst._zod).check ?? (_b.check = () => {});
		});
		const $ZodCheckRegex = /*@__PURE__*/ $constructor("$ZodCheckRegex", (inst, def) => {
			$ZodCheckStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				def.pattern.lastIndex = 0;
				if (def.pattern.test(payload.value)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "regex",
					input: payload.value,
					pattern: def.pattern.toString(),
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckLowerCase = /*@__PURE__*/ $constructor("$ZodCheckLowerCase", (inst, def) => {
			def.pattern ?? (def.pattern = lowercase);
			$ZodCheckStringFormat.init(inst, def);
		});
		const $ZodCheckUpperCase = /*@__PURE__*/ $constructor("$ZodCheckUpperCase", (inst, def) => {
			def.pattern ?? (def.pattern = uppercase);
			$ZodCheckStringFormat.init(inst, def);
		});
		const $ZodCheckIncludes = /*@__PURE__*/ $constructor("$ZodCheckIncludes", (inst, def) => {
			$ZodCheck.init(inst, def);
			const escapedRegex = escapeRegex(def.includes);
			def.pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
			inst._zod.check = (payload) => {
				if (payload.value.includes(def.includes, def.position)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "includes",
					includes: def.includes,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckStartsWith = /*@__PURE__*/ $constructor("$ZodCheckStartsWith", (inst, def) => {
			$ZodCheck.init(inst, def);
			const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
			def.pattern ?? (def.pattern = pattern);
			inst._zod.check = (payload) => {
				if (payload.value.startsWith(def.prefix)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "starts_with",
					prefix: def.prefix,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckEndsWith = /*@__PURE__*/ $constructor("$ZodCheckEndsWith", (inst, def) => {
			$ZodCheck.init(inst, def);
			const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
			def.pattern ?? (def.pattern = pattern);
			inst._zod.check = (payload) => {
				if (payload.value.endsWith(def.suffix)) return;
				payload.issues.push({
					origin: "string",
					code: "invalid_format",
					format: "ends_with",
					suffix: def.suffix,
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCheckOverwrite = /*@__PURE__*/ $constructor("$ZodCheckOverwrite", (inst, def) => {
			$ZodCheck.init(inst, def);
			inst._zod.check = (payload) => {
				payload.value = def.tx(payload.value);
			};
		});
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/doc.js
		var Doc = class {
			constructor(args = [], closed = {}) {
				this.content = [];
				this.indent = 0;
				this.args = args;
				this.closed = closed;
			}
			indented(fn) {
				this.indent += 1;
				try {
					fn(this);
				} finally {
					this.indent -= 1;
				}
			}
			write(arg) {
				if (typeof arg === "function") {
					arg(this, { execution: "sync" });
					arg(this, { execution: "async" });
					return;
				}
				const lines = arg.split("\n").filter((x) => x);
				const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
				const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
				for (const line of dedented) this.content.push(line);
			}
			compile() {
				const F = Function;
				const content = this?.content ?? [``];
				return new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {\n${content.join("\n")}\n};`)(...Object.values(this.closed));
			}
		};
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/versions.js
		const version = {
			major: 4,
			minor: 6,
			patch: 7
		};
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/schemas.js
		const $ZodType = /*@__PURE__*/ $constructor("$ZodType", (inst, def) => {
			var _a;
			inst ?? (inst = {});
			inst._zod.def = def;
			inst._zod.bag = inst._zod.bag || {};
			inst._zod.version = version;
			const defChecks = inst._zod.def.checks;
			const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
			for (const ch of checks) for (const fn of ch._zod.onattach) fn(inst);
			if (checks.length === 0) {
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred?.push(() => {
					inst._zod.run = inst._zod.parse;
				});
			} else {
				const runChecks = (payload, checks, ctx) => {
					if (payload.memo) return payload;
					let isAborted = aborted(payload);
					let asyncResult;
					for (const ch of checks) {
						if (ch._zod.def.when) {
							if (explicitlyAborted(payload)) continue;
							if (!ch._zod.def.when(payload)) continue;
						} else if (isAborted) continue;
						const currLen = payload.issues.length;
						const _ = ch._zod.check(payload);
						if (_ instanceof Promise && ctx?.async === false) throw new $ZodAsyncError();
						if (asyncResult || _ instanceof Promise) asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
							await _;
							if (payload.issues.length === currLen) return;
							attachSchema(payload.issues, currLen, inst);
							if (!isAborted) isAborted = aborted(payload, currLen);
						});
						else {
							if (payload.issues.length === currLen) continue;
							attachSchema(payload.issues, currLen, inst);
							if (!isAborted) isAborted = aborted(payload, currLen);
						}
					}
					if (asyncResult) return asyncResult.then(() => {
						return payload;
					});
					return payload;
				};
				const handleCanaryResult = (canary, payload, ctx) => {
					if (aborted(canary)) {
						canary.aborted = true;
						return canary;
					}
					const checkResult = runChecks(payload, checks, ctx);
					if (checkResult instanceof Promise) {
						if (ctx.async === false) throw new $ZodAsyncError();
						return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
					}
					return inst._zod.parse(checkResult, ctx);
				};
				inst._zod.run = (payload, ctx) => {
					if (ctx.skipChecks) return inst._zod.parse(payload, ctx);
					if (ctx.direction === "backward") {
						const canary = inst._zod.parse({
							value: payload.value,
							issues: []
						}, {
							...ctx,
							skipChecks: true
						});
						if (canary instanceof Promise) return canary.then((canary) => {
							return handleCanaryResult(canary, payload, ctx);
						});
						return handleCanaryResult(canary, payload, ctx);
					}
					const result = inst._zod.parse(payload, ctx);
					if (result instanceof Promise) {
						if (ctx.async === false) throw new $ZodAsyncError();
						return result.then((result) => runChecks(result, checks, ctx));
					}
					return runChecks(result, checks, ctx);
				};
			}
		}, {
			get "~standard"() {
				return hide(this, "~standard", standardProps(this));
			},
			set "~standard"(value) {
				own(this, "~standard", value);
			}
		});
		/** The Standard Schema surface for `inst`. Shared so wrappers can extend it without forcing it. */
		const toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
		async function validateAsync(inst, value) {
			const ctx = { async: true };
			return toStandardResult(await inst._zod.run({
				value,
				issues: []
			}, ctx), ctx);
		}
		function standardProps(inst) {
			return {
				validate: (value) => {
					const ctx = { async: false };
					try {
						const r = inst._zod.run({
							value,
							issues: []
						}, ctx);
						if (!(r instanceof Promise)) return toStandardResult(r, ctx);
					} catch (_) {}
					return validateAsync(inst, value);
				},
				vendor: "zod",
				version: 1
			};
		}
		const $ZodString = /*@__PURE__*/ $constructor("$ZodString", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = def.pattern ?? anyString;
			inst._zod.parse = (payload, _) => {
				if (def.coerce) try {
					payload.value = String(payload.value);
				} catch (_) {}
				if (typeof payload.value === "string") return payload;
				payload.issues.push({
					expected: "string",
					code: "invalid_type",
					input: payload.value,
					inst
				});
				return payload;
			};
		});
		const $ZodStringFormat = /*@__PURE__*/ $constructor("$ZodStringFormat", (inst, def) => {
			$ZodCheckStringFormat.init(inst, def);
			$ZodString.init(inst, def);
		});
		const $ZodGUID = /*@__PURE__*/ $constructor("$ZodGUID", (inst, def) => {
			def.pattern ?? (def.pattern = guid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodUUID = /*@__PURE__*/ $constructor("$ZodUUID", (inst, def) => {
			if (def.version) {
				const v = {
					v1: 1,
					v2: 2,
					v3: 3,
					v4: 4,
					v5: 5,
					v6: 6,
					v7: 7,
					v8: 8
				}[def.version];
				if (v === void 0) throw new Error(`Invalid UUID version: "${def.version}"`);
				def.pattern ?? (def.pattern = uuid(v));
			} else def.pattern ?? (def.pattern = uuid());
			$ZodStringFormat.init(inst, def);
		});
		const $ZodEmail = /*@__PURE__*/ $constructor("$ZodEmail", (inst, def) => {
			def.pattern ?? (def.pattern = email);
			$ZodStringFormat.init(inst, def);
		});
		function canParseURL(input) {
			try {
				if (typeof URL !== "undefined" && typeof URL.canParse === "function") return URL.canParse(input);
				new URL(input);
				return true;
			} catch {
				return false;
			}
		}
		function validateURL(trimmed, def) {
			if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) return canParseURL(trimmed) || 2;
			return parseURLObject(trimmed, def);
		}
		/** Parses a URL while preserving the non-normalizing HTTP guard. */
		function parseURLObject(trimmed, def) {
			if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) return 1;
			try {
				if (typeof URL !== "undefined") {
					const URLStatic = URL;
					if (typeof URLStatic.parse === "function") return URLStatic.parse(trimmed) ?? 2;
				}
				return new URL(trimmed);
			} catch {
				return 2;
			}
		}
		const asciiTabOrNewline = /[\t\n\r]/g;
		/** The URL parser deletes every ASCII tab, LF and CR from its input before it parses, so `new URL("https://exa\nmple.com")` reports on `example.com`. Applying the same deletion to the returned value closes the half of that divergence which can move the host; the parser's other rewrite, stripping C0 controls at the edges, cannot. */
		function stripTabAndNewline(value) {
			return value.replace(asciiTabOrNewline, "");
		}
		function urlHostnameOk(url, hostname) {
			hostname.lastIndex = 0;
			return hostname.test(url.hostname);
		}
		function urlProtocolOk(url, protocol) {
			protocol.lastIndex = 0;
			return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
		}
		const $ZodURL = /*@__PURE__*/ $constructor("$ZodURL", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				try {
					const trimmed = payload.value.trim();
					const url = validateURL(trimmed, def);
					if (url === 1) {
						payload.issues.push({
							code: "invalid_format",
							format: "url",
							note: "Invalid URL format",
							input: payload.value,
							inst,
							continue: !def.abort
						});
						return;
					}
					if (url === 2) {
						payload.issues.push({
							code: "invalid_format",
							format: "url",
							input: payload.value,
							inst,
							continue: !def.abort
						});
						return;
					}
					if (url === true) {
						payload.value = stripTabAndNewline(trimmed);
						return;
					}
					if (def.hostname && !urlHostnameOk(url, def.hostname)) payload.issues.push({
						code: "invalid_format",
						format: "url",
						note: "Invalid hostname",
						pattern: def.hostname.source,
						input: payload.value,
						inst,
						continue: !def.abort
					});
					if (def.protocol && !urlProtocolOk(url, def.protocol)) payload.issues.push({
						code: "invalid_format",
						format: "url",
						note: "Invalid protocol",
						pattern: def.protocol.source,
						input: payload.value,
						inst,
						continue: !def.abort
					});
					payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
					return;
				} catch (_) {
					payload.issues.push({
						code: "invalid_format",
						format: "url",
						input: payload.value,
						inst,
						continue: !def.abort
					});
				}
			};
		});
		const $ZodEmoji = /*@__PURE__*/ $constructor("$ZodEmoji", (inst, def) => {
			def.pattern ?? (def.pattern = emoji());
			$ZodStringFormat.init(inst, def);
		});
		const $ZodNanoID = /*@__PURE__*/ $constructor("$ZodNanoID", (inst, def) => {
			if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1)) throw new Error(`Invalid nanoid length: ${def.length}`);
			def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length));
			$ZodStringFormat.init(inst, def);
		});
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link $ZodCUID2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const $ZodCUID = /*@__PURE__*/ $constructor("$ZodCUID", (inst, def) => {
			def.pattern ?? (def.pattern = cuid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodCUID2 = /*@__PURE__*/ $constructor("$ZodCUID2", (inst, def) => {
			def.pattern ?? (def.pattern = cuid2);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodULID = /*@__PURE__*/ $constructor("$ZodULID", (inst, def) => {
			def.pattern ?? (def.pattern = ulid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodXID = /*@__PURE__*/ $constructor("$ZodXID", (inst, def) => {
			def.pattern ?? (def.pattern = xid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodKSUID = /*@__PURE__*/ $constructor("$ZodKSUID", (inst, def) => {
			def.pattern ?? (def.pattern = ksuid);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODateTime = /*@__PURE__*/ $constructor("$ZodISODateTime", (inst, def) => {
			def.pattern ?? (def.pattern = datetime(def));
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODate = /*@__PURE__*/ $constructor("$ZodISODate", (inst, def) => {
			def.pattern ?? (def.pattern = date);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISOTime = /*@__PURE__*/ $constructor("$ZodISOTime", (inst, def) => {
			def.pattern ?? (def.pattern = time(def));
			$ZodStringFormat.init(inst, def);
		});
		const $ZodISODuration = /*@__PURE__*/ $constructor("$ZodISODuration", (inst, def) => {
			def.pattern ?? (def.pattern = duration);
			$ZodStringFormat.init(inst, def);
		});
		const $ZodIPv4 = /*@__PURE__*/ $constructor("$ZodIPv4", (inst, def) => {
			def.pattern ?? (def.pattern = ipv4);
			$ZodStringFormat.init(inst, def);
		});
		/** An IPv6 address is written with hex digits, colons and dots, and nothing else. The guard is what makes the check below an IPv6 check: `new URL("http://[...]")` parses an authority, not an address, so `@` and `\` re-delimit it and `"::@1\\"` validates against the host `0.0.0.1`. The URL parser also deletes ASCII tab, LF and CR rather than failing, which is how `"::1\n"` validated as `::1`. */
		const ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
		function isValidIPv6(value) {
			if (!ipv6Alphabet.test(value)) return false;
			return canParseURL(`http://[${value}]`);
		}
		const $ZodIPv6 = /*@__PURE__*/ $constructor("$ZodIPv6", (inst, def) => {
			def.pattern ?? (def.pattern = ipv6);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (!isValidIPv6(payload.value)) payload.issues.push({
					code: "invalid_format",
					format: "ipv6",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodCIDRv4 = /*@__PURE__*/ $constructor("$ZodCIDRv4", (inst, def) => {
			def.pattern ?? (def.pattern = cidrv4);
			$ZodStringFormat.init(inst, def);
		});
		function isValidCIDRv6(value) {
			const parts = value.split("/");
			if (parts.length !== 2) return false;
			const [address, prefix] = parts;
			if (!prefix) return false;
			const prefixNum = Number(prefix);
			if (`${prefixNum}` !== prefix) return false;
			if (prefixNum < 0 || prefixNum > 128) return false;
			return isValidIPv6(address);
		}
		const $ZodCIDRv6 = /*@__PURE__*/ $constructor("$ZodCIDRv6", (inst, def) => {
			def.pattern ?? (def.pattern = cidrv6);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (!isValidCIDRv6(payload.value)) payload.issues.push({
					code: "invalid_format",
					format: "cidrv6",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		function isValidBase64(data) {
			if (data === "") return true;
			if (/\s/.test(data)) return false;
			if (data.length % 4 !== 0) return false;
			try {
				atob(data);
				return true;
			} catch {
				return false;
			}
		}
		const base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
		const $ZodBase64 = /*@__PURE__*/ $constructor("$ZodBase64", (inst, def) => {
			def.pattern ?? (def.pattern = base64Charset);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidBase64(payload.value)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "base64",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const base64urlCharset = /^[A-Za-z0-9_-]*$/;
		function isValidBase64URL(data) {
			if (!base64urlCharset.test(data)) return false;
			const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
			return isValidBase64(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
		}
		const $ZodBase64URL = /*@__PURE__*/ $constructor("$ZodBase64URL", (inst, def) => {
			def.pattern ?? (def.pattern = base64urlCharset);
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidBase64URL(payload.value)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "base64url",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodE164 = /*@__PURE__*/ $constructor("$ZodE164", (inst, def) => {
			def.pattern ?? (def.pattern = e164);
			$ZodStringFormat.init(inst, def);
		});
		function isValidJWT(token, algorithm = null) {
			try {
				const tokensParts = token.split(".");
				if (tokensParts.length !== 3) return false;
				const [header] = tokensParts;
				if (!header) return false;
				const parsedHeader = JSON.parse(atob(header));
				if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT") return false;
				if (!parsedHeader.alg) return false;
				if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm)) return false;
				return true;
			} catch {
				return false;
			}
		}
		const $ZodJWT = /*@__PURE__*/ $constructor("$ZodJWT", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			inst._zod.check = (payload) => {
				if (isValidJWT(payload.value, def.alg)) return;
				payload.issues.push({
					code: "invalid_format",
					format: "jwt",
					input: payload.value,
					inst,
					continue: !def.abort
				});
			};
		});
		const $ZodNumber = /*@__PURE__*/ $constructor("$ZodNumber", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = number$1;
			inst._zod.parse = (payload, _ctx) => {
				if (def.coerce) try {
					payload.value = Number(payload.value);
				} catch (_) {}
				const input = payload.value;
				if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) return payload;
				const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : void 0 : void 0;
				payload.issues.push({
					expected: "number",
					code: "invalid_type",
					input,
					inst,
					...received ? { received } : {}
				});
				return payload;
			};
		});
		const $ZodNumberFormat = /*@__PURE__*/ $constructor("$ZodNumberFormat", (inst, def) => {
			$ZodCheckNumberFormat.init(inst, def);
			$ZodNumber.init(inst, def);
		});
		const $ZodBoolean = /*@__PURE__*/ $constructor("$ZodBoolean", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.pattern = boolean$1;
			inst._zod.parse = (payload, _ctx) => {
				if (def.coerce) try {
					payload.value = Boolean(payload.value);
				} catch (_) {}
				const input = payload.value;
				if (typeof input === "boolean") return payload;
				payload.issues.push({
					expected: "boolean",
					code: "invalid_type",
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodUnknown = /*@__PURE__*/ $constructor("$ZodUnknown", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload) => payload;
		});
		const $ZodNever = /*@__PURE__*/ $constructor("$ZodNever", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, _ctx) => {
				payload.issues.push({
					expected: "never",
					code: "invalid_type",
					input: payload.value,
					inst
				});
				return payload;
			};
		});
		function capSize(inst, size) {
			const caps = sizeCaps(inst._zod.def.checks);
			if (!caps.length) return;
			const cap = Math.min(...caps.map((c) => c[0]));
			const parse = inst._zod.parse;
			inst._zod.parse = (payload, ctx) => {
				const n = size(payload.value);
				if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
					for (const [max, ch] of sizeCaps(inst._zod.def.checks)) if (n > max && ch._zod.def.when(payload)) {
						const start = payload.issues.length;
						ch._zod.check(payload);
						payload.issues[start].continue = false;
						attachSchema(payload.issues, start, inst);
						return payload;
					}
				}
				return parse(payload, ctx);
			};
		}
		const arraySize = (input) => Array.isArray(input) ? input.length : -1;
		function handleArrayResult(result, final, index) {
			if (result.issues.length) final.issues.push(...prefixIssues(index, result.issues));
			final.value[index] = result.value;
		}
		const $ZodArray = /*@__PURE__*/ $constructor("$ZodArray", (inst, def) => {
			$ZodType.init(inst, def);
			const memo = globalConfig.memoizer;
			memo?.attach(inst);
			inst._zod.parse = (payload, ctx) => {
				const input = payload.value;
				if (!Array.isArray(input)) {
					payload.issues.push({
						expected: "array",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
				const proms = [];
				const abortEarly = ctx?.abortEarly;
				for (let i = 0; i < input.length; i++) {
					const item = input[i];
					const result = def.element._zod.run({
						value: item,
						issues: []
					}, ctx);
					if (result instanceof Promise) proms.push(result.then((result) => handleArrayResult(result, payload, i)));
					else {
						handleArrayResult(result, payload, i);
						if (abortEarly && result.issues.length !== 0 && aborted(result)) break;
					}
				}
				if (proms.length) return Promise.all(proms).then(() => payload);
				return payload;
			};
			capSize(inst, arraySize);
		});
		function handlePropertyResult(result, final, key, input, optin, optout) {
			const isPresent = key in input;
			const isOptionalOut = optout === "optional";
			if (!isPresent && isOptionalOut && optin === "optional") return;
			if (result.issues.length) {
				if (optin !== void 0 && isOptionalOut && !isPresent) return;
				final.issues.push(...prefixIssues(key, result.issues));
			}
			if (!isPresent && optin === void 0) {
				if (!result.issues.length) final.issues.push({
					code: "invalid_type",
					expected: "nonoptional",
					input: void 0,
					path: [key]
				});
				return;
			}
			if (result.value === void 0) {
				if (isPresent || optin === "defaulted" && !isOptionalOut) final.value[key] = void 0;
			} else final.value[key] = result.value;
		}
		const NO_SYMBOL_KEYS = [];
		function normalizeDef(def) {
			const keys = Object.keys(def.shape);
			const ownSymbols = Object.getOwnPropertySymbols(def.shape);
			const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
			const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
			for (const k of allKeys) if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
			const okeys = optionalKeys(def.shape);
			return {
				...def,
				allKeys,
				symbolKeys,
				keySet: new Set(keys),
				numKeys: keys.length,
				optionalKeys: new Set(okeys)
			};
		}
		function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
			const unrecognized = [];
			const keySet = def.keySet;
			const _catchall = def.catchall._zod;
			const t = _catchall.def.type;
			const optin = _catchall.optin;
			const optout = _catchall.optout;
			let seen = 0;
			for (const key in input) {
				if (abortEarly && payload.issues.length !== seen) {
					if (aborted(payload, seen)) break;
					seen = payload.issues.length;
				}
				if (keySet.has(key)) continue;
				if (key === "__proto__") {
					if (t === "never") unrecognized.push(key);
					continue;
				}
				if (t === "never") {
					unrecognized.push(key);
					continue;
				}
				const r = _catchall.run({
					value: input[key],
					issues: []
				}, ctx);
				if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
				else handlePropertyResult(r, payload, key, input, optin, optout);
			}
			if (unrecognized.length) payload.issues.push({
				code: "unrecognized_keys",
				keys: unrecognized,
				input,
				inst,
				continue: true
			});
			if (!proms.length) return payload;
			return Promise.all(proms).then(() => {
				return payload;
			});
		}
		const $ZodObject = /*@__PURE__*/ $constructor("$ZodObject", (inst, def) => {
			$ZodType.init(inst, def);
			const desc = Object.getOwnPropertyDescriptor(def, "shape");
			const sh = desc?.get ? desc.get.raw : def.shape ?? {};
			if (sh) {
				const get = () => {
					const newSh = { ...sh };
					Object.defineProperty(def, "shape", { value: newSh });
					get.raw = newSh;
					return newSh;
				};
				get.raw = sh;
				Object.defineProperty(def, "shape", { get });
			}
			const _normalized = cached(() => normalizeDef(def));
			defineLazyInternal(inst, "propValues", (zod) => {
				const shape = zod.def.shape;
				const propValues = {};
				for (const key in shape) {
					const field = shape[key]._zod;
					if (field.values) {
						if (!Object.prototype.hasOwnProperty.call(propValues, key)) assignProp(propValues, key, /* @__PURE__ */ new Set());
						for (const v of field.values) propValues[key].add(v);
						if (field.optin !== void 0) propValues[key].add(void 0);
					}
				}
				return propValues;
			});
			const isObject$1 = isObject;
			const catchall = def.catchall;
			let value;
			const memo = globalConfig.memoizer;
			memo?.attach(inst);
			inst._zod.parse = (payload, ctx) => {
				value ?? (value = _normalized.value);
				const input = payload.value;
				if (!isObject$1(input)) {
					payload.issues.push({
						expected: "object",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
				const proms = [];
				const shape = value.shape;
				const abortEarly = ctx?.abortEarly;
				let seen = payload.issues.length;
				for (const key of value.allKeys) {
					if (abortEarly && payload.issues.length !== seen) {
						if (aborted(payload, seen)) break;
						seen = payload.issues.length;
					}
					if (key === "__proto__") continue;
					const el = shape[key];
					const optin = el._zod.optin;
					const optout = el._zod.optout;
					const r = el._zod.run({
						value: input[key],
						issues: []
					}, ctx);
					if (r instanceof Promise) proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
					else handlePropertyResult(r, payload, key, input, optin, optout);
				}
				if (!catchall) return proms.length ? Promise.all(proms).then(() => payload) : payload;
				return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
			};
		});
		const $ZodObjectJIT = /*@__PURE__*/ $constructor("$ZodObjectJIT", (inst, def) => {
			$ZodObject.init(inst, def);
			const superParse = inst._zod.parse;
			const _normalized = cached(() => normalizeDef(def));
			const memo = globalConfig.memoizer;
			const generateFastpass = (shape) => {
				const normalized = _normalized.value;
				const syms = normalized.symbolKeys;
				const doc = new Doc(["payload", "ctx"], {
					shape,
					inst,
					memo,
					syms
				});
				const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
				const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
				doc.write(`const input = payload.value;`);
				const ids = Object.create(null);
				let counter = 0;
				for (const key of normalized.allKeys) ids[key] = `key_${counter++}`;
				doc.write(memo ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
				for (const key of normalized.allKeys) {
					if (key === "__proto__") continue;
					const id = ids[key];
					const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
					const isPresent = `${k} in input`;
					const schema = shape[key];
					const optin = schema?._zod?.optin;
					const isOptionalIn = optin !== void 0;
					const isOptionalOut = schema?._zod?.optout === "optional";
					doc.write(`const ${id} = ${parseStr(k)};`);
					if (isOptionalIn && isOptionalOut) {
						const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
						doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
					} else if (!isOptionalIn) doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
					else {
						doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
						if (optin === "defaulted") doc.write(`newResult[${k}] = ${id}.value;`);
						else doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
					}
				}
				doc.write(`payload.value = newResult;`);
				doc.write(`return payload;`);
				return doc.compile();
			};
			let fastpass;
			const isObject$2 = isObject;
			const jit = !globalConfig.jitless;
			const fastEnabled = jit && allowsEval.value;
			const catchall = def.catchall;
			let value;
			inst._zod.parse = (payload, ctx) => {
				value ?? (value = _normalized.value);
				const input = payload.value;
				if (!isObject$2(input)) {
					payload.issues.push({
						expected: "object",
						code: "invalid_type",
						input,
						inst
					});
					return payload;
				}
				if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
					if (!fastpass) fastpass = generateFastpass(def.shape);
					payload = fastpass(payload, ctx);
					if (!catchall) return payload;
					return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
				}
				return superParse(payload, ctx);
			};
		});
		function handleUnionResults(results, final, inst, ctx) {
			for (const result of results) if (result.issues.length === 0) {
				final.value = result.value;
				return final;
			}
			const nonaborted = results.filter((r) => !aborted(r));
			if (nonaborted.length === 1) {
				final.value = nonaborted[0].value;
				return nonaborted[0];
			}
			final.issues.push({
				code: "invalid_union",
				input: final.value,
				inst,
				errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
			});
			return final;
		}
		const $ZodUnion = /*@__PURE__*/ $constructor("$ZodUnion", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0);
			defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
			defineLazyInternal(inst, "values", (zod) => {
				if (zod.def.options.every((o) => o._zod.values)) return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
			});
			defineLazyInternal(inst, "pattern", (zod) => {
				if (zod.def.options.every((o) => o._zod.pattern)) {
					const patterns = zod.def.options.map((o) => o._zod.pattern);
					return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
				}
			});
			const first = def.options.length === 1 ? def.options[0]._zod.run : null;
			inst._zod.parse = (payload, ctx) => {
				if (first) return first(payload, ctx);
				let async = false;
				const results = [];
				for (const option of def.options) {
					const result = option._zod.run({
						value: payload.value,
						issues: []
					}, ctx);
					if (result instanceof Promise) {
						results.push(result);
						async = true;
					} else {
						if (result.issues.length === 0) return result;
						results.push(result);
					}
				}
				if (!async) return handleUnionResults(results, payload, inst, ctx);
				return Promise.all(results).then((results) => {
					return handleUnionResults(results, payload, inst, ctx);
				});
			};
		});
		const $ZodIntersection = /*@__PURE__*/ $constructor("$ZodIntersection", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, ctx) => {
				const input = payload.value;
				const left = def.left._zod.run({
					value: input,
					issues: []
				}, ctx);
				const right = def.right._zod.run({
					value: input,
					issues: []
				}, ctx);
				if (left instanceof Promise || right instanceof Promise) return Promise.all([left, right]).then(([left, right]) => {
					return handleIntersectionResults(payload, left, right);
				});
				return handleIntersectionResults(payload, left, right);
			};
		});
		function mergeValues(a, b) {
			if (a === b) return {
				valid: true,
				data: a
			};
			if (a instanceof Date && b instanceof Date && +a === +b) return {
				valid: true,
				data: a
			};
			if (isPlainObject(a) && isPlainObject(b)) {
				const bKeys = Object.keys(b);
				const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
				const newObj = {
					...a,
					...b
				};
				if (Object.prototype.hasOwnProperty.call(newObj, "__proto__")) delete newObj.__proto__;
				for (const key of sharedKeys) {
					if (key === "__proto__") continue;
					const sharedValue = mergeValues(a[key], b[key]);
					if (!sharedValue.valid) return {
						valid: false,
						mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
					};
					newObj[key] = sharedValue.data;
				}
				return {
					valid: true,
					data: newObj
				};
			}
			if (Array.isArray(a) && Array.isArray(b)) {
				if (a.length !== b.length) return {
					valid: false,
					mergeErrorPath: []
				};
				const newArray = [];
				for (let index = 0; index < a.length; index++) {
					const itemA = a[index];
					const itemB = b[index];
					const sharedValue = mergeValues(itemA, itemB);
					if (!sharedValue.valid) return {
						valid: false,
						mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
					};
					newArray.push(sharedValue.data);
				}
				return {
					valid: true,
					data: newArray
				};
			}
			return {
				valid: false,
				mergeErrorPath: []
			};
		}
		function handleIntersectionResults(result, left, right) {
			const unrecKeys = /* @__PURE__ */ new Map();
			let unrecIssue;
			const keyIssues = /* @__PURE__ */ new Map();
			const collect = (iss, side) => {
				let keys;
				if (iss.code === "unrecognized_keys" && !iss.path?.length) {
					unrecIssue ?? (unrecIssue = iss);
					keys = iss.keys;
				} else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
					const k = String(iss.path[0]);
					if (!keyIssues.has(k)) keyIssues.set(k, iss);
					keys = [k];
				} else return false;
				for (const k of keys) {
					if (!unrecKeys.has(k)) unrecKeys.set(k, {});
					unrecKeys.get(k)[side] = true;
				}
				return true;
			};
			for (const iss of left.issues) if (!collect(iss, "l")) result.issues.push(iss);
			for (const iss of right.issues) if (!collect(iss, "r")) result.issues.push(iss);
			const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
			if (bothKeys.length) {
				const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
				if (aggregated.length) result.issues.push({
					...unrecIssue,
					keys: aggregated
				});
				for (const k of bothKeys) if (!aggregated.includes(k) && keyIssues.has(k)) result.issues.push(keyIssues.get(k));
			}
			const merged = mergeValues(left.value, right.value);
			if (!merged.valid) {
				if (aborted(result)) return result;
				throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
			}
			result.value = merged.data;
			return result;
		}
		const $ZodEnum = /*@__PURE__*/ $constructor("$ZodEnum", (inst, def) => {
			$ZodType.init(inst, def);
			const values = getEnumValues(def.entries);
			const valuesSet = new Set(values);
			inst._zod.values = valuesSet;
			defineLazyInternal(inst, "pattern", (zod) => {
				const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
				return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
			});
			inst._zod.parse = (payload, _ctx) => {
				const input = payload.value;
				if (valuesSet.has(input)) return payload;
				payload.issues.push({
					code: "invalid_value",
					values,
					input,
					inst
				});
				return payload;
			};
		});
		const $ZodTransform = /*@__PURE__*/ $constructor("$ZodTransform", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "optional";
			globalConfig.memoizer?.guard(inst);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
				const _out = def.transform(payload.value, payload);
				if (ctx.async) return (_out instanceof Promise ? _out : Promise.resolve(_out)).then((output) => {
					payload.value = output;
					return payload;
				});
				if (_out instanceof Promise) throw new $ZodAsyncError();
				payload.value = _out;
				return payload;
			};
		});
		function handleOptionalResult(payload, result) {
			payload.value = result.issues.length ? void 0 : result.value;
			return payload;
		}
		const $ZodOptional = /*@__PURE__*/ $constructor("$ZodOptional", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
			inst._zod.optout = "optional";
			defineLazyInternal(inst, "values", (zod) => {
				const values = zod.def.innerType._zod.values;
				return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
			});
			defineLazyInternal(inst, "pattern", (zod) => {
				const pattern = zod.def.innerType._zod.pattern;
				return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				if (payload.value === void 0) {
					if (def.innerType._zod.optin !== "defaulted") return payload;
					const result = def.innerType._zod.run({
						value: payload.value,
						issues: []
					}, ctx);
					if (result instanceof Promise) return result.then((result) => handleOptionalResult(payload, result));
					return handleOptionalResult(payload, result);
				}
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodExactOptional = /*@__PURE__*/ $constructor("$ZodExactOptional", (inst, def) => {
			$ZodOptional.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
			inst._zod.parse = (payload, ctx) => {
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodNullable = /*@__PURE__*/ $constructor("$ZodNullable", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
			defineLazyInternal(inst, "pattern", (zod) => {
				const pattern = zod.def.innerType._zod.pattern;
				return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
			});
			defineLazyInternal(inst, "values", (zod) => {
				return zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				if (payload.value === null) return payload;
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodDefault = /*@__PURE__*/ $constructor("$ZodDefault", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "defaulted";
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				if (payload.value === void 0) {
					payload.value = def.defaultValue;
					/**
					* $ZodDefault returns the default value immediately in forward direction.
					* It doesn't pass the default value into the validator ("prefault"). There's no reason to pass the default value through validation. The validity of the default is enforced by TypeScript statically. Otherwise, it's the responsibility of the user to ensure the default is valid. In the case of pipes with divergent in/out types, you can specify the default on the `in` schema of your ZodPipe to set a "prefault" for the pipe.   */
					return payload;
				}
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then((result) => handleDefaultResult(result, def));
				return handleDefaultResult(result, def);
			};
		});
		function handleDefaultResult(payload, def) {
			if (payload.value === void 0) payload.value = def.defaultValue;
			return payload;
		}
		const $ZodPrefault = /*@__PURE__*/ $constructor("$ZodPrefault", (inst, def) => {
			$ZodType.init(inst, def);
			inst._zod.optin = "defaulted";
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				if (payload.value === void 0) payload.value = def.defaultValue;
				return def.innerType._zod.run(payload, ctx);
			};
		});
		const $ZodNonOptional = /*@__PURE__*/ $constructor("$ZodNonOptional", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => {
				const v = zod.def.innerType._zod.values;
				return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
			});
			inst._zod.parse = (payload, ctx) => {
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then((result) => handleNonOptionalResult(result, inst));
				return handleNonOptionalResult(result, inst);
			};
		});
		function handleNonOptionalResult(payload, inst) {
			if (!payload.issues.length && payload.value === void 0) payload.issues.push({
				code: "invalid_type",
				expected: "nonoptional",
				input: payload.value,
				inst
			});
			return payload;
		}
		function handleCatchResult(payload, result, def, ctx) {
			if (!result.issues.length) {
				payload.value = result.value;
				if (result.memo) payload.memo = true;
				return payload;
			}
			payload.value = def.catchValue({
				...result,
				value: payload.value,
				error: { issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config())) },
				input: payload.value
			});
			return payload;
		}
		const $ZodCatch = /*@__PURE__*/ $constructor("$ZodCatch", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				const result = def.innerType._zod.run({
					value: payload.value,
					issues: []
				}, ctx);
				if (result instanceof Promise) return result.then((result) => handleCatchResult(payload, result, def, ctx));
				return handleCatchResult(payload, result, def, ctx);
			};
		});
		const $ZodPipe = /*@__PURE__*/ $constructor("$ZodPipe", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
			defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
			defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") {
					const right = def.out._zod.run(payload, ctx);
					if (right instanceof Promise) return right.then((right) => handlePipeResult(right, def.in, ctx));
					return handlePipeResult(right, def.in, ctx);
				}
				const left = def.in._zod.run(payload, ctx);
				if (left instanceof Promise) return left.then((left) => handlePipeResult(left, def.out, ctx));
				return handlePipeResult(left, def.out, ctx);
			};
		});
		function handlePipeResult(left, next, ctx) {
			if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
				left.aborted = true;
				return left;
			}
			return next._zod.run({
				value: left.value,
				issues: left.issues
			}, ctx);
		}
		const $ZodReadonly = /*@__PURE__*/ $constructor("$ZodReadonly", (inst, def) => {
			$ZodType.init(inst, def);
			defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
			defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
			defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
			defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
			inst._zod.parse = (payload, ctx) => {
				if (ctx.direction === "backward") return def.innerType._zod.run(payload, ctx);
				const result = def.innerType._zod.run(payload, ctx);
				if (result instanceof Promise) return result.then(handleReadonlyResult);
				return handleReadonlyResult(result);
			};
		});
		function handleReadonlyResult(payload) {
			if (!payload.memo) payload.value = Object.freeze(payload.value);
			return payload;
		}
		const $ZodCustom = /*@__PURE__*/ $constructor("$ZodCustom", (inst, def) => {
			$ZodCheck.init(inst, def);
			$ZodType.init(inst, def);
			inst._zod.parse = (payload, _) => {
				return payload;
			};
			inst._zod.check = (payload) => {
				const input = payload.value;
				const r = def.fn(input);
				if (r instanceof Promise) return r.then((r) => handleRefineResult(r, payload, input, inst));
				handleRefineResult(r, payload, input, inst);
			};
		});
		function handleRefineResult(result, payload, input, inst) {
			if (!result) {
				const _iss = {
					code: "custom",
					input,
					inst,
					path: [...inst._zod.def.path ?? []],
					continue: !inst._zod.def.abort
				};
				if (inst._zod.def.params) _iss.params = inst._zod.def.params;
				payload.issues.push(issue(_iss));
			}
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/memoizer.js
		var $ZodCyclicError = class extends Error {
			constructor() {
				super(`Cannot parse a reference cycle that closes through a transform`);
				this.name = "ZodCyclicError";
			}
		};
		/** Keyed off the context object every schema in one parse call already shares. */
		const STATE = "~memo";
		const NO_ISSUES = [];
		function isRef(value) {
			return value !== null && typeof value === "object";
		}
		function cloneIssues(issues) {
			return issues.map((iss) => iss.path ? {
				...iss,
				path: iss.path.slice()
			} : { ...iss });
		}
		const recursive = /*@__PURE__*/ new WeakMap();
		/** What the walk established, in order of certainty: ordered so the strongest answer among children wins. */
		const NONE = 0;
		const ASSUMED = 1;
		const PROVEN = 2;
		/** Whether this schema's subtree contains a cycle, so one parse can re-enter it. */
		function isRecursive(inst, stack, resolve) {
			const cached = recursive.get(inst);
			if (cached !== void 0) return cached ? PROVEN : NONE;
			if (stack.has(inst)) return PROVEN;
			stack.add(inst);
			let result = NONE;
			const check = (child) => {
				if (result !== PROVEN && child?._zod) {
					const answer = isRecursive(child, stack, resolve);
					if (answer > result) result = answer;
				}
			};
			const shape = (sh, spread) => {
				let answer = NONE;
				for (const key of Reflect.ownKeys(sh)) {
					const desc = Object.getOwnPropertyDescriptor(sh, key);
					if (spread && !desc.enumerable) continue;
					const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
					if (child > answer) answer = child;
				}
				return answer;
			};
			const merge = (answer) => {
				if (answer > result) result = answer;
			};
			const def = inst._zod.def;
			switch (def.type) {
				case "object": {
					const raw = rawShape(def);
					merge(raw ? shape(raw, true) : ASSUMED);
					check(def.catchall);
					break;
				}
				case "array":
					check(def.element);
					break;
				case "tuple":
					for (const el of def.items) check(el);
					check(def.rest);
					break;
				case "record":
				case "map":
					check(def.keyType);
					check(def.valueType);
					break;
				case "set":
					check(def.valueType);
					break;
				case "union":
					for (const el of def.options) check(el);
					break;
				case "intersection":
					check(def.left);
					check(def.right);
					break;
				case "optional":
				case "nullable":
				case "default":
				case "prefault":
				case "catch":
				case "readonly":
				case "nonoptional":
				case "promise":
				case "success":
					check(def.innerType);
					break;
				case "pipe":
					check(def.in);
					check(def.out);
					break;
				case "function":
					check(def.input);
					check(def.output);
					break;
				case "lazy": {
					const inner = def._cachedInner ?? (resolve ? inst._zod.innerType : void 0);
					merge(inner ? isRecursive(inner, stack, false) : ASSUMED);
					break;
				}
				case "template_literal":
				case "string":
				case "number":
				case "int":
				case "boolean":
				case "bigint":
				case "symbol":
				case "undefined":
				case "null":
				case "void":
				case "never":
				case "any":
				case "unknown":
				case "date":
				case "nan":
				case "enum":
				case "literal":
				case "file":
				case "transform":
				case "custom": break;
				default: for (const key in def) {
					const desc = Object.getOwnPropertyDescriptor(def, key);
					if (!desc || desc.get) continue;
					const value = desc.value;
					if (!value || typeof value !== "object") continue;
					if (value._zod) check(value);
					else if (Array.isArray(value)) for (const el of value) check(el);
				}
			}
			stack.delete(inst);
			return settle(inst, result);
		}
		/** An assumed answer must not outlive the resolution that settles it, so only a certain one is cached. */
		function settle(inst, answer) {
			if (answer !== ASSUMED) recursive.set(inst, answer === PROVEN);
			return answer;
		}
		function bucketFor(state, inst) {
			let bucket = state.buckets.get(inst);
			if (!bucket) {
				bucket = /* @__PURE__ */ new WeakMap();
				state.buckets.set(inst, bucket);
			}
			return bucket;
		}
		let handoff;
		const open = [];
		const memo = {
			alloc(_inst, payload, empty) {
				const bucket = handoff;
				if (!bucket) return empty;
				handoff = void 0;
				const entry = {
					value: empty,
					issues: null
				};
				bucket.set(payload.value, entry);
				open.push(entry);
				return empty;
			},
			guard(inst) {
				var _a;
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred.push(() => {
					const base = inst._zod.parse;
					const wrapped = (payload, ctx) => {
						if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value)) throw new $ZodCyclicError();
						return base(payload, ctx);
					};
					inst._zod.parse = wrapped;
					if (inst._zod.run === base) inst._zod.run = wrapped;
				});
			},
			attach(inst) {
				var _a;
				let isRecursiveInst;
				let rechecked = false;
				let lastCtx;
				let lastBucket;
				(_a = inst._zod).deferred ?? (_a.deferred = []);
				inst._zod.deferred.push(() => {
					const base = inst._zod.parse;
					const wrapped = (payload, ctx) => {
						if (isRecursiveInst === void 0) {
							const walked = isRecursive(inst, /* @__PURE__ */ new Set(), false);
							if (walked === NONE) {
								inst._zod.parse = base;
								if (inst._zod.run === wrapped) inst._zod.run = base;
								return base(payload, ctx);
							}
							if (walked === PROVEN || rechecked) isRecursiveInst = true;
							else rechecked = true;
						}
						const input = payload.value;
						if (!isRef(input)) return base(payload, ctx);
						let state = ctx[STATE];
						if (!state) {
							state = {
								buckets: /* @__PURE__ */ new WeakMap(),
								backEdges: void 0
							};
							ctx[STATE] = state;
						}
						let bucket;
						if (lastCtx === ctx) bucket = lastBucket;
						else {
							bucket = bucketFor(state, inst);
							lastCtx = ctx;
							lastBucket = bucket;
						}
						const hit = bucket.get(input);
						if (hit) {
							payload.value = hit.value;
							if (hit.issues) {
								if (hit.issues.length) payload.issues.push(...cloneIssues(hit.issues));
							} else {
								payload.memo = true;
								state.backEdges ?? (state.backEdges = /* @__PURE__ */ new WeakSet());
								state.backEdges.add(hit.value);
							}
							return payload;
						}
						handoff = bucket;
						const depth = open.length;
						const result = base(payload, ctx);
						handoff = void 0;
						const entry = open.length > depth ? open.pop() : void 0;
						if (result instanceof Promise) return result.then((r) => {
							if (entry) entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
							return r;
						});
						if (entry) entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
						return result;
					};
					inst._zod.parse = wrapped;
					if (inst._zod.run === base) inst._zod.run = wrapped;
				});
			}
		};
		/** The memoizer that gives containers cycle support. `zod` installs it by default; `zod/mini` opts in with `config({ memoizer: memoizer() })`. */
		function memoizer() {
			return memo;
		}
		/** Whether this value is a node a back-edge resolved to before it finished. */
		function isBackEdge(ctx, value) {
			const backEdges = ctx[STATE]?.backEdges;
			return backEdges !== void 0 && isRef(value) && backEdges.has(value);
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/locales/en.js
		const error = () => {
			const Sizable = {
				string: {
					unit: "characters",
					verb: "to have"
				},
				file: {
					unit: "bytes",
					verb: "to have"
				},
				array: {
					unit: "items",
					verb: "to have"
				},
				set: {
					unit: "items",
					verb: "to have"
				},
				map: {
					unit: "entries",
					verb: "to have"
				}
			};
			function getSizing(origin) {
				return Sizable[origin] ?? null;
			}
			const FormatDictionary = {
				regex: "input",
				email: "email address",
				url: "URL",
				emoji: "emoji",
				uuid: "UUID",
				uuidv4: "UUIDv4",
				uuidv6: "UUIDv6",
				nanoid: "nanoid",
				guid: "GUID",
				cuid: "cuid",
				cuid2: "cuid2",
				ulid: "ULID",
				xid: "XID",
				ksuid: "KSUID",
				datetime: "ISO datetime",
				date: "ISO date",
				time: "ISO time",
				duration: "ISO duration",
				ipv4: "IPv4 address",
				ipv6: "IPv6 address",
				mac: "MAC address",
				cidrv4: "IPv4 range",
				cidrv6: "IPv6 range",
				base64: "base64-encoded string",
				base64url: "base64url-encoded string",
				json_string: "JSON string",
				e164: "E.164 number",
				currency_code: "currency code",
				credit_card: "credit card number",
				iban: "IBAN",
				jwt: "JWT",
				template_literal: "input"
			};
			const TypeDictionary = { nan: "NaN" };
			function getTypeName(type, input) {
				if (type === "number" && typeof input === "number" && !Number.isFinite(input)) return String(input);
				return TypeDictionary[type] ?? type;
			}
			return (issue) => {
				switch (issue.code) {
					case "invalid_type": return `Invalid input: expected ${getTypeName(issue.expected)}, received ${getTypeName(parsedType(issue.input), issue.input)}`;
					case "invalid_value":
						if (issue.values.length === 1) return `Invalid input: expected ${stringifyPrimitive(issue.values[0])}`;
						return `Invalid option: expected one of ${joinValues(issue.values, "|")}`;
					case "too_big": {
						const adj = issue.exact ? "exactly " : issue.inclusive ? "<=" : "<";
						const sizing = getSizing(issue.origin);
						if (sizing) return `Too big: expected ${issue.origin ?? "value"} to have ${adj}${issue.maximum.toString()} ${sizing.unit ?? "elements"}`;
						return `Too big: expected ${issue.origin ?? "value"} to be ${adj}${issue.maximum.toString()}`;
					}
					case "too_small": {
						const adj = issue.exact ? "exactly " : issue.inclusive ? ">=" : ">";
						const sizing = getSizing(issue.origin);
						if (sizing) return `Too small: expected ${issue.origin} to have ${adj}${issue.minimum.toString()} ${sizing.unit}`;
						return `Too small: expected ${issue.origin} to be ${adj}${issue.minimum.toString()}`;
					}
					case "invalid_format": {
						const _issue = issue;
						if (_issue.format === "starts_with") return `Invalid string: must start with "${_issue.prefix}"`;
						if (_issue.format === "ends_with") return `Invalid string: must end with "${_issue.suffix}"`;
						if (_issue.format === "includes") return `Invalid string: must include "${_issue.includes}"`;
						if (_issue.format === "regex") return `Invalid string: must match pattern ${_issue.pattern}`;
						return `Invalid ${FormatDictionary[_issue.format] ?? issue.format}`;
					}
					case "not_multiple_of": return `Invalid number: must be a multiple of ${issue.divisor}`;
					case "unrecognized_keys": return `Unrecognized key${issue.keys.length > 1 ? "s" : ""}: ${joinValues(issue.keys, ", ")}`;
					case "invalid_key": return `Invalid key in ${issue.origin}`;
					case "invalid_union":
						if (issue.options && Array.isArray(issue.options) && issue.options.length > 0) return `Invalid discriminator value. Expected ${issue.options.map((o) => `'${o}'`).join(" | ")}`;
						if (issue.inclusive === false) return "Invalid input: more than one option matched";
						return "Invalid input";
					case "invalid_element": return `Invalid value in ${issue.origin}`;
					default: return `Invalid input`;
				}
			};
		};
		function en_default() {
			return { localeError: error() };
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/registries.js
		var _a;
		var $ZodRegistry = class {
			constructor() {
				this._map = /* @__PURE__ */ new WeakMap();
				this._idmap = /* @__PURE__ */ new Map();
			}
			add(schema, ..._meta) {
				const meta = _meta[0];
				this._map.set(schema, meta);
				if (meta && typeof meta === "object" && "id" in meta) this._idmap.set(meta.id, schema);
				return this;
			}
			clear() {
				this._map = /* @__PURE__ */ new WeakMap();
				this._idmap = /* @__PURE__ */ new Map();
				return this;
			}
			remove(schema) {
				const meta = this._map.get(schema);
				if (meta && typeof meta === "object" && "id" in meta) this._idmap.delete(meta.id);
				this._map.delete(schema);
				return this;
			}
			get(schema) {
				const p = schema._zod.parent;
				if (p) {
					const pm = { ...this.get(p) ?? {} };
					delete pm.id;
					const f = {
						...pm,
						...this._map.get(schema)
					};
					return Object.keys(f).length ? f : void 0;
				}
				return this._map.get(schema);
			}
			has(schema) {
				return this._map.has(schema);
			}
		};
		function registry() {
			return new $ZodRegistry();
		}
		(_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
		const globalRegistry = globalThis.__zod_globalRegistry;
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/api.js
		function snapshotChecks(def) {
			if (def.checks) def.checks = [...def.checks];
			return def;
		}
		// @__NO_SIDE_EFFECTS__
		function _string(Class, params) {
			return new Class(snapshotChecks({
				type: "string",
				...normalizeParams(params)
			}));
		}
		// @__NO_SIDE_EFFECTS__
		function _email(Class, params) {
			return new Class({
				type: "string",
				format: "email",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _guid(Class, params) {
			return new Class({
				type: "string",
				format: "guid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuid(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv4(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v4",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv6(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v6",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uuidv7(Class, params) {
			return new Class({
				type: "string",
				format: "uuid",
				check: "string_format",
				abort: false,
				version: "v7",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _url(Class, params) {
			return new Class({
				type: "string",
				format: "url",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _emoji(Class, params) {
			return new Class({
				type: "string",
				format: "emoji",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _nanoid(Class, params) {
			return new Class({
				type: "string",
				format: "nanoid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link _cuid2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		// @__NO_SIDE_EFFECTS__
		function _cuid(Class, params) {
			return new Class({
				type: "string",
				format: "cuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cuid2(Class, params) {
			return new Class({
				type: "string",
				format: "cuid2",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ulid(Class, params) {
			return new Class({
				type: "string",
				format: "ulid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _xid(Class, params) {
			return new Class({
				type: "string",
				format: "xid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ksuid(Class, params) {
			return new Class({
				type: "string",
				format: "ksuid",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ipv4(Class, params) {
			return new Class({
				type: "string",
				format: "ipv4",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _ipv6(Class, params) {
			return new Class({
				type: "string",
				format: "ipv6",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cidrv4(Class, params) {
			return new Class({
				type: "string",
				format: "cidrv4",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _cidrv6(Class, params) {
			return new Class({
				type: "string",
				format: "cidrv6",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _base64(Class, params) {
			return new Class({
				type: "string",
				format: "base64",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _base64url(Class, params) {
			return new Class({
				type: "string",
				format: "base64url",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _e164(Class, params) {
			return new Class({
				type: "string",
				format: "e164",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _jwt(Class, params) {
			return new Class({
				type: "string",
				format: "jwt",
				check: "string_format",
				abort: false,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDateTime(Class, params) {
			return new Class({
				type: "string",
				format: "datetime",
				check: "string_format",
				offset: false,
				local: false,
				precision: null,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDate(Class, params) {
			return new Class({
				type: "string",
				format: "date",
				check: "string_format",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoTime(Class, params) {
			return new Class({
				type: "string",
				format: "time",
				check: "string_format",
				precision: null,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _isoDuration(Class, params) {
			return new Class({
				type: "string",
				format: "duration",
				check: "string_format",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _number(Class, params) {
			return new Class(snapshotChecks({
				type: "number",
				checks: [],
				...normalizeParams(params)
			}));
		}
		// @__NO_SIDE_EFFECTS__
		function _int(Class, params) {
			return new Class({
				type: "number",
				check: "number_format",
				abort: false,
				format: "safeint",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _boolean(Class, params) {
			return new Class({
				type: "boolean",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _unknown(Class) {
			return new Class({ type: "unknown" });
		}
		// @__NO_SIDE_EFFECTS__
		function _never(Class, params) {
			return new Class({
				type: "never",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lt(value, params) {
			return new $ZodCheckLessThan({
				check: "less_than",
				...normalizeParams(params),
				value,
				inclusive: false
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lte(value, params) {
			return new $ZodCheckLessThan({
				check: "less_than",
				...normalizeParams(params),
				value,
				inclusive: true
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _gt(value, params) {
			return new $ZodCheckGreaterThan({
				check: "greater_than",
				...normalizeParams(params),
				value,
				inclusive: false
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _gte(value, params) {
			return new $ZodCheckGreaterThan({
				check: "greater_than",
				...normalizeParams(params),
				value,
				inclusive: true
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _multipleOf(value, params) {
			return new $ZodCheckMultipleOf({
				check: "multiple_of",
				...normalizeParams(params),
				value
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _maxLength(maximum, params) {
			return new $ZodCheckMaxLength({
				check: "max_length",
				...normalizeParams(params),
				maximum
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _minLength(minimum, params) {
			return new $ZodCheckMinLength({
				check: "min_length",
				...normalizeParams(params),
				minimum
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _length(length, params) {
			return new $ZodCheckLengthEquals({
				check: "length_equals",
				...normalizeParams(params),
				length
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _regex(pattern, params) {
			return new $ZodCheckRegex({
				check: "string_format",
				format: "regex",
				...normalizeParams(params),
				pattern
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _lowercase(params) {
			return new $ZodCheckLowerCase({
				check: "string_format",
				format: "lowercase",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _uppercase(params) {
			return new $ZodCheckUpperCase({
				check: "string_format",
				format: "uppercase",
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _includes(includes, params) {
			return new $ZodCheckIncludes({
				check: "string_format",
				format: "includes",
				...normalizeParams(params),
				includes
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _startsWith(prefix, params) {
			return new $ZodCheckStartsWith({
				check: "string_format",
				format: "starts_with",
				...normalizeParams(params),
				prefix
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _endsWith(suffix, params) {
			return new $ZodCheckEndsWith({
				check: "string_format",
				format: "ends_with",
				...normalizeParams(params),
				suffix
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _overwrite(tx) {
			return new $ZodCheckOverwrite({
				check: "overwrite",
				tx
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _normalize(form) {
			return /* @__PURE__ */ _overwrite((input) => input.normalize(form));
		}
		// @__NO_SIDE_EFFECTS__
		function _trim() {
			return /* @__PURE__ */ _overwrite((input) => input.trim());
		}
		// @__NO_SIDE_EFFECTS__
		function _toLowerCase() {
			return /* @__PURE__ */ _overwrite((input) => input.toLowerCase());
		}
		// @__NO_SIDE_EFFECTS__
		function _toUpperCase() {
			return /* @__PURE__ */ _overwrite((input) => input.toUpperCase());
		}
		// @__NO_SIDE_EFFECTS__
		function _slugify() {
			return /* @__PURE__ */ _overwrite((input) => slugify(input));
		}
		// @__NO_SIDE_EFFECTS__
		function _array(Class, element, params) {
			return new Class({
				type: "array",
				element,
				...normalizeParams(params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _refine(Class, fn, _params) {
			return new Class({
				type: "custom",
				check: "custom",
				fn,
				...normalizeParams(_params)
			});
		}
		// @__NO_SIDE_EFFECTS__
		function _superRefine(fn, params) {
			const ch = /* @__PURE__ */ _check((payload) => {
				payload.addIssue = (issue$2) => {
					if (typeof issue$2 === "string") payload.issues.push(issue(issue$2, payload.value, ch._zod.def));
					else {
						const _issue = issue$2;
						if (_issue.fatal) _issue.continue = false;
						_issue.code ?? (_issue.code = "custom");
						if (!("input" in _issue)) _issue.input = payload.value;
						_issue.inst ?? (_issue.inst = ch);
						_issue.continue ?? (_issue.continue = !ch._zod.def.abort);
						payload.issues.push(issue(_issue));
					}
				};
				return fn(payload.value, payload);
			}, params);
			return ch;
		}
		// @__NO_SIDE_EFFECTS__
		function _check(fn, params) {
			const ch = new $ZodCheck({
				check: "custom",
				...normalizeParams(params)
			});
			ch._zod.check = fn;
			return ch;
		}
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/to-json-schema.js
		function assignProps(target, ...sources) {
			for (const source of sources) for (const key of Reflect.ownKeys(source)) if (Object.prototype.propertyIsEnumerable.call(source, key)) assignProp(target, key, source[key]);
			return target;
		}
		function initializeContext(params) {
			let target = params?.target ?? "draft-2020-12";
			if (target === "draft-4") target = "draft-04";
			if (target === "draft-7") target = "draft-07";
			return {
				processors: params.processors ?? {},
				metadataRegistry: params?.metadata ?? globalRegistry,
				target,
				unrepresentable: params?.unrepresentable ?? "throw",
				override: params?.override ?? (() => {}),
				io: params?.io ?? "output",
				counter: 0,
				seen: /* @__PURE__ */ new Map(),
				sharedDefsExtractedFor: void 0,
				sharedEmitDoneFor: void 0,
				cycles: params?.cycles ?? "ref",
				reused: params?.reused ?? "inline",
				intersections: [],
				deferred: [],
				external: params?.external ?? void 0
			};
		}
		/**
		* Applies the `unrepresentable` setting at a site that has no JSON Schema equivalent. Throws
		* `message` unless the setting (or the handler's return value) says otherwise. Returns `true` if a
		* custom JSON Schema was written into `json`, in which case the caller must not write its own.
		*/
		function handleUnrepresentable(schema, ctx, json, params, message) {
			const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({
				zodSchema: schema,
				path: params.path,
				message
			}) : ctx.unrepresentable;
			if (result === "any") return false;
			if (result === void 0 || result === "throw") throw new Error(message);
			Object.assign(json, result);
			return true;
		}
		function processSchema(schema, ctx, _params = {
			path: [],
			schemaPath: []
		}) {
			var _a;
			const def = schema._zod.def;
			const seen = ctx.seen.get(schema);
			if (seen) {
				seen.count++;
				if (_params.schemaPath.includes(schema)) seen.cycle = _params.path;
				return seen.schema;
			}
			const result = {
				schema: {},
				count: 1,
				cycle: void 0,
				path: _params.path
			};
			ctx.seen.set(schema, result);
			ctx.sharedDefsExtractedFor = void 0;
			ctx.sharedEmitDoneFor = void 0;
			const overrideSchema = schema._zod.toJSONSchema?.();
			if (overrideSchema) result.schema = overrideSchema;
			else {
				const params = {
					..._params,
					schemaPath: [..._params.schemaPath, schema],
					path: _params.path
				};
				if (schema._zod.processJSONSchema) schema._zod.processJSONSchema(ctx, result.schema, params);
				else {
					const _json = result.schema;
					const processor = ctx.processors[def.type];
					if (!processor) throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
					processor(schema, ctx, _json, params);
				}
				const parent = schema._zod.parent;
				if (parent) {
					if (!result.ref) result.ref = parent;
					processSchema(parent, ctx, params);
					ctx.seen.get(parent).isParent = true;
				}
			}
			const meta = ctx.metadataRegistry.get(schema);
			if (meta) assignProps(result.schema, meta);
			if (ctx.io === "input" && isTransforming(schema)) {
				delete result.schema.examples;
				delete result.schema.default;
			}
			if (ctx.io === "input" && "_prefault" in result.schema) (_a = result.schema).default ?? (_a.default = result.schema._prefault);
			delete result.schema._prefault;
			return ctx.seen.get(schema).schema;
		}
		function encodeJSONPointerSegment(segment) {
			return segment.replace(/~/g, "~0").replace(/\//g, "~1");
		}
		function extractDefs(ctx, schema) {
			const root = ctx.seen.get(schema);
			if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
			if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external) return;
			const idToSchema = /* @__PURE__ */ new Map();
			for (const entry of ctx.seen.entries()) {
				const id = ctx.metadataRegistry.get(entry[0])?.id;
				if (id) {
					const existing = idToSchema.get(id);
					if (existing && existing !== entry[0]) throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
					idToSchema.set(id, entry[0]);
				}
			}
			const makeURI = (entry) => {
				const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
				if (ctx.external) {
					const externalId = ctx.external.registry.get(entry[0])?.id;
					const uriGenerator = ctx.external.uri ?? ((id) => id);
					if (externalId) return { ref: uriGenerator(externalId) };
					const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
					entry[1].defId = id;
					return {
						defId: id,
						ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}`
					};
				}
				const uriPrefix = `#`;
				const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
				if (entry[1] === root && !entry[1].schema.id) return { ref: uriPrefix };
				const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
				return {
					defId,
					ref: defUriPrefix + encodeJSONPointerSegment(defId)
				};
			};
			const extractToDef = (entry) => {
				if (entry[1].schema.$ref) return;
				const seen = entry[1];
				const { ref, defId } = makeURI(entry);
				seen.def = { ...seen.schema };
				if (defId) seen.defId = defId;
				const schema = seen.schema;
				for (const key in schema) delete schema[key];
				schema.$ref = ref;
			};
			if (ctx.cycles === "throw") for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (seen.cycle) throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
			}
			for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (schema === entry[0]) {
					extractToDef(entry);
					continue;
				}
				if (ctx.external) {
					const ext = ctx.external.registry.get(entry[0])?.id;
					if (schema !== entry[0] && ext) {
						extractToDef(entry);
						continue;
					}
				}
				if (ctx.metadataRegistry.get(entry[0])?.id) {
					extractToDef(entry);
					continue;
				}
				if (seen.cycle) {
					extractToDef(entry);
					continue;
				}
				if (seen.count > 1) {
					if (ctx.reused === "ref") extractToDef(entry);
				}
			}
			if (ctx.external) ctx.sharedDefsExtractedFor = ctx.external;
		}
		/** Rewrites `anyOf: [{type: "a"}, {type: "b"}]` to `type: ["a", "b"]`, which every JSON Schema draft treats as equivalent and most consumers render far better for the nullable case. Only branches that are a bare type assertion qualify — anything carrying a constraint, `$ref`, `const` or metadata is left alone. Runs after `flattenRef`, so a branch an override decorated or `$defs` extraction turned into a `$ref` is no longer bare and correctly stays in `anyOf`. `oneOf` is excluded: `integer` and `number` overlap, so "exactly one" and "at least one" are not the same there. OpenAPI 3.0 is excluded: its `type` must be a single string. */
		function compactTypeUnion(schema) {
			const options = schema.anyOf;
			if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0) return;
			const types = [];
			for (const option of options) {
				if (!option || typeof option !== "object") return;
				compactTypeUnion(option);
				const keys = Object.keys(option);
				if (keys.length !== 1 || keys[0] !== "type") return;
				const type = option.type;
				for (const member of Array.isArray(type) ? type : [type]) {
					if (typeof member !== "string") return;
					if (!types.includes(member)) types.push(member);
				}
			}
			delete schema.anyOf;
			schema.type = types.length === 1 ? types[0] : types;
		}
		/** Keywords `foldIntersection` knows how to combine. Anything else — `$ref`, `patternProperties`,
		* an annotation like `description` — makes a member unfoldable, so a constraint this does not
		* understand leaves the `allOf` alone instead of being silently dropped or misattributed. */
		const FOLDABLE_KEYS = /* @__PURE__ */ new Set([
			"type",
			"properties",
			"required",
			"additionalProperties"
		]);
		const UNION_KEYS = ["oneOf", "anyOf"];
		/** A member's constraint on a key it does not declare itself. A `catchall` states one; `false`, an absent `additionalProperties`, and the empty schema a loose object emits state nothing. */
		function undeclaredConstraint(member) {
			const extra = member.additionalProperties;
			if (extra === void 0 || extra === false || typeof extra !== "object" || extra === null) return null;
			return Object.keys(extra).length ? extra : null;
		}
		/** Combines object members into the single object they describe together, or returns `null` if any of them carries a keyword outside {@link FOLDABLE_KEYS}. */
		function foldObjects(members) {
			const objects = [];
			for (const member of members) {
				if (typeof member !== "object" || member.type !== "object") return null;
				for (const key in member) if (!FOLDABLE_KEYS.has(key)) return null;
				objects.push(member);
			}
			const properties = {};
			const required = /* @__PURE__ */ new Set();
			for (const object of objects) {
				for (const key in object.properties) {
					if (Object.prototype.hasOwnProperty.call(properties, key)) continue;
					const parts = [];
					for (const other of objects) {
						const part = other.properties?.[key] ?? undeclaredConstraint(other);
						if (part === null || part === void 0) continue;
						if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part))) parts.push(part);
					}
					assignProp(properties, key, parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts });
				}
				for (const key of object.required ?? []) required.add(key);
			}
			const folded = {
				type: "object",
				properties
			};
			if (required.size) folded.required = [...required];
			if (objects.every((object) => object.additionalProperties === false)) folded.additionalProperties = false;
			else {
				const constraints = [];
				for (const object of objects) {
					const constraint = undeclaredConstraint(object);
					if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint))) constraints.push(constraint);
				}
				if (constraints.length === 1) folded.additionalProperties = constraints[0];
				else if (constraints.length > 1) folded.additionalProperties = { allOf: constraints };
			}
			return folded;
		}
		/** `additionalProperties` in an `allOf` member sees only that member's own `properties`, so two
		* closed object members reject each other's keys and the schema validates nothing. Zod's parser
		* pools the key sets instead — `handleIntersectionResults` reports a key as unrecognized only when
		* *every* side rejects it — so the emitted schema has to pool them too, and folding the members
		* into one object is the encoding that says so on every target.
		*
		* This runs from `finalize`, after `extractDefs`, which is what keeps it clear of the `$ref`
		* machinery: a member extracted into `$defs` is already a `$ref` by now and declines to fold, so it
		* keeps its reference and its own closedness rather than being inlined as a stale copy. */
		function foldIntersection(json) {
			const allOf = json.allOf;
			if (!Array.isArray(allOf) || allOf.length < 2) return;
			for (const key of FOLDABLE_KEYS) if (key in json) return;
			const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
			let folded = null;
			if (!unions.length) folded = foldObjects(allOf);
			else {
				const union = unions[0];
				const keyword = UNION_KEYS.find((k) => Array.isArray(union[k]));
				if (Object.keys(union).length !== 1) return;
				const rest = allOf.filter((m) => m !== union);
				const branches = union[keyword].map((branch) => foldObjects([...rest, branch]));
				if (branches.some((b) => !b)) return;
				folded = { [keyword]: branches };
			}
			if (!folded) return;
			delete json.allOf;
			assignProps(json, folded);
		}
		function finalize(ctx, schema) {
			const root = ctx.seen.get(schema);
			if (!root) throw new Error("Unprocessed schema. This is a bug in Zod.");
			const flattenRef = (zodSchema) => {
				const seen = ctx.seen.get(zodSchema);
				if (seen.ref === null) return;
				const schema = seen.def ?? seen.schema;
				const _cached = { ...schema };
				const ref = seen.ref;
				seen.ref = null;
				if (ref) {
					flattenRef(ref);
					const refSeen = ctx.seen.get(ref);
					const refSchema = refSeen.schema;
					if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
						schema.allOf = schema.allOf ?? [];
						schema.allOf.push(refSchema);
					} else assignProps(schema, refSchema);
					assignProps(schema, _cached);
					if (zodSchema._zod.parent === ref) for (const key in schema) {
						if (key === "$ref" || key === "allOf") continue;
						if (!(key in _cached)) delete schema[key];
					}
					if (refSchema.$ref && refSeen.def) for (const key in schema) {
						if (key === "$ref" || key === "allOf") continue;
						if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) delete schema[key];
					}
				}
				const parent = zodSchema._zod.parent;
				if (parent && parent !== ref) {
					flattenRef(parent);
					const parentSeen = ctx.seen.get(parent);
					if (parentSeen?.schema.$ref) {
						schema.$ref = parentSeen.schema.$ref;
						if (parentSeen.def) for (const key in schema) {
							if (key === "$ref" || key === "allOf") continue;
							if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) delete schema[key];
						}
					}
				}
				ctx.override({
					zodSchema,
					jsonSchema: schema,
					path: seen.path ?? []
				});
			};
			if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
				for (const entry of [...ctx.seen.entries()].reverse()) flattenRef(entry[0]);
				if (ctx.target !== "openapi-3.0") for (const entry of ctx.seen.entries()) compactTypeUnion(entry[1].def ?? entry[1].schema);
				for (const rewrite of ctx.deferred) rewrite();
				if (ctx.intersections.length) {
					const carriers = /* @__PURE__ */ new Map();
					for (const seen of ctx.seen.values()) for (const json of [seen.schema, seen.def]) {
						const allOf = json?.allOf;
						if (!Array.isArray(allOf)) continue;
						const existing = carriers.get(allOf);
						if (existing) existing.push(json);
						else carriers.set(allOf, [json]);
					}
					for (const allOf of ctx.intersections) for (const json of carriers.get(allOf) ?? []) foldIntersection(json);
				}
			}
			const result = {};
			if (ctx.target === "draft-2020-12") result.$schema = "https://json-schema.org/draft/2020-12/schema";
			else if (ctx.target === "draft-07") result.$schema = "http://json-schema.org/draft-07/schema#";
			else if (ctx.target === "draft-04") result.$schema = "http://json-schema.org/draft-04/schema#";
			else if (ctx.target === "openapi-3.0") {}
			if (ctx.external?.uri) {
				const id = ctx.external.registry.get(schema)?.id;
				if (!id) throw new Error("Schema is missing an `id` property");
				result.$id = ctx.external.uri(id);
			}
			assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
			const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
			if (rootMetaId !== void 0 && result.id === rootMetaId) delete result.id;
			const defs = ctx.external?.defs ?? {};
			if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) for (const entry of ctx.seen.entries()) {
				const seen = entry[1];
				if (seen.def && seen.defId) {
					if (seen.def.id === seen.defId) delete seen.def.id;
					assignProp(defs, seen.defId, seen.def);
				}
			}
			if (ctx.external) ctx.sharedEmitDoneFor = ctx.external;
			if (ctx.external) {} else if (Object.keys(defs).length > 0) {
				if (ctx.target === "draft-2020-12") result.$defs = defs;
				else result.definitions = defs;
			}
			try {
				const finalized = JSON.parse(JSON.stringify(result));
				Object.defineProperty(finalized, "~standard", {
					value: {
						...schema["~standard"],
						jsonSchema: {
							input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
							output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
						}
					},
					enumerable: false,
					writable: false
				});
				return finalized;
			} catch (_err) {
				throw new Error("Error converting schema to JSON.");
			}
		}
		function isTransforming(_schema, _ctx) {
			const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
			if (ctx.seen.has(_schema)) return false;
			ctx.seen.add(_schema);
			const def = _schema._zod.def;
			if (def.type === "transform") return true;
			if (def.type === "array") return isTransforming(def.element, ctx);
			if (def.type === "set") return isTransforming(def.valueType, ctx);
			if (def.type === "lazy") return isTransforming(def.getter(), ctx);
			if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") return isTransforming(def.innerType, ctx);
			if (def.type === "intersection") return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
			if (def.type === "record" || def.type === "map") return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
			if (def.type === "pipe") {
				if (_schema._zod.traits.has("$ZodCodec")) return true;
				return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
			}
			if (def.type === "object") {
				for (const key in def.shape) if (isTransforming(def.shape[key], ctx)) return true;
				return false;
			}
			if (def.type === "union") {
				for (const option of def.options) if (isTransforming(option, ctx)) return true;
				return false;
			}
			if (def.type === "tuple") {
				for (const item of def.items) if (isTransforming(item, ctx)) return true;
				if (def.rest && isTransforming(def.rest, ctx)) return true;
				return false;
			}
			return false;
		}
		/**
		* Creates a toJSONSchema method for a schema instance.
		* This encapsulates the logic of initializing context, processing, extracting defs, and finalizing.
		*/
		const createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
			const ctx = initializeContext({
				...params,
				processors
			});
			processSchema(schema, ctx);
			extractDefs(ctx, schema);
			return finalize(ctx, schema);
		};
		const createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
			const { libraryOptions, target } = params ?? {};
			const ctx = initializeContext({
				...libraryOptions ?? {},
				target,
				io,
				processors
			});
			processSchema(schema, ctx);
			extractDefs(ctx, schema);
			return finalize(ctx, schema);
		};
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/core/json-schema-processors.js
		const narrowMin = (agg, key, value) => {
			if (agg[key] === void 0 || value > agg[key]) agg[key] = value;
		};
		const narrowMax = (agg, key, value) => {
			if (agg[key] === void 0 || value < agg[key]) agg[key] = value;
		};
		const narrowBoth = (agg, value) => {
			narrowMin(agg, "minimum", value);
			narrowMax(agg, "maximum", value);
		};
		const addDivisor = (agg, value) => {
			agg.multipleOf ?? (agg.multipleOf = []);
			if (!agg.multipleOf.includes(value)) agg.multipleOf.push(value);
		};
		const addPattern = (agg, pattern) => {
			agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set());
			agg.patterns.add(pattern);
		};
		const intersectMime = (agg, mime) => {
			agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
		};
		const setFormat = (agg, format) => {
			agg.format = format;
			if (format.includes("int")) agg.isInt = true;
		};
		const minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
		const maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
		const formatContributor = (ranges) => (agg, def) => {
			setFormat(agg, def.format);
			const [minimum, maximum] = ranges[def.format];
			narrowMin(agg, "minimum", minimum);
			narrowMax(agg, "maximum", maximum);
		};
		const contributors = {
			greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
			less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
			multiple_of: (agg, def) => addDivisor(agg, def.value),
			number_format: formatContributor(NUMBER_FORMAT_RANGES),
			bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
			min_length: minContributor,
			max_length: maxContributor,
			length_equals: (agg, def) => narrowBoth(agg, def.length),
			min_size: minContributor,
			max_size: maxContributor,
			size_equals: (agg, def) => narrowBoth(agg, def.size),
			string_format: (agg, def) => {
				setFormat(agg, def.format);
				if (def.pattern) addPattern(agg, def.pattern);
				if (def.format === "base64" || def.format === "base64url") agg.contentEncoding = def.format;
				if (def.local || def.precision === -1) agg.laxFormat = true;
			},
			mime_type: (agg, def) => intersectMime(agg, def.mime)
		};
		function aggregateChecks(schema) {
			const agg = {};
			const def = schema._zod.def;
			const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
			for (const ch of list) contributors[ch._zod.def.check]?.(agg, ch._zod.def);
			const bag = schema._zod.bag;
			if (bag.minimum !== void 0) narrowMin(agg, "minimum", bag.minimum);
			if (bag.exclusiveMinimum !== void 0) narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
			if (bag.maximum !== void 0) narrowMax(agg, "maximum", bag.maximum);
			if (bag.exclusiveMaximum !== void 0) narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
			if (bag.multipleOf !== void 0) addDivisor(agg, bag.multipleOf);
			if (bag.format !== void 0) {
				agg.format ?? (agg.format = bag.format);
				if (bag.format.includes("int")) agg.isInt = true;
			}
			if (bag.mime) intersectMime(agg, bag.mime);
			for (const pattern of bag.patterns ?? []) addPattern(agg, pattern);
			return agg;
		}
		const formatMap = {
			guid: "uuid",
			url: "uri",
			datetime: "date-time",
			json_string: "json-string",
			regex: ""
		};
		const exactPatterns = /* @__PURE__ */ new Map([[base64Charset, base64], [base64urlCharset, base64url]]);
		const exactPattern = (p) => exactPatterns.get(p) ?? p;
		const stringProcessor = (schema, ctx, _json, _params) => {
			const json = _json;
			json.type = "string";
			const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
			if (typeof minimum === "number") json.minLength = minimum;
			if (typeof maximum === "number") json.maxLength = maximum;
			if (format) {
				json.format = formatMap[format] ?? format;
				if (json.format === "") delete json.format;
				if (format === "time" || laxFormat) delete json.format;
			}
			if (contentEncoding) json.contentEncoding = contentEncoding;
			if (patterns && patterns.size > 0) {
				const patternList = [...patterns].map(exactPattern);
				if (patternList.length === 1) json.pattern = patternList[0].source;
				else if (patternList.length > 1) json.allOf = [...patternList.map((regex) => ({
					...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
					pattern: regex.source
				}))];
			}
		};
		const numberProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
			json.type = isInt ? "integer" : "number";
			const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
			const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
			const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
			if (exMin) {
				if (legacy) {
					json.minimum = exclusiveMinimum;
					json.exclusiveMinimum = true;
				} else json.exclusiveMinimum = exclusiveMinimum;
			} else if (typeof minimum === "number") json.minimum = minimum;
			if (exMax) {
				if (legacy) {
					json.maximum = exclusiveMaximum;
					json.exclusiveMaximum = true;
				} else json.exclusiveMaximum = exclusiveMaximum;
			} else if (typeof maximum === "number") json.maximum = maximum;
			if (multipleOf) {
				const divisors = /* @__PURE__ */ new Set();
				for (const divisor of multipleOf) if (Number.isFinite(divisor) && divisor !== 0) divisors.add(Math.abs(divisor));
				else handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
				const [first, ...rest] = divisors;
				if (first !== void 0) json.multipleOf = first;
				if (rest.length) json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
			}
		};
		const booleanProcessor = (_schema, _ctx, json, _params) => {
			json.type = "boolean";
		};
		const neverProcessor = (_schema, _ctx, json, _params) => {
			json.not = {};
		};
		const enumProcessor = (schema, _ctx, json, _params) => {
			const def = schema._zod.def;
			const values = getEnumValues(def.entries);
			if (values.length === 0) {
				json.not = {};
				return;
			}
			if (values.every((v) => typeof v === "number")) json.type = "number";
			if (values.every((v) => typeof v === "string")) json.type = "string";
			json.enum = values;
		};
		const customProcessor = (schema, ctx, json, params) => {
			handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
		};
		const transformProcessor = (schema, ctx, json, params) => {
			handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
		};
		const arrayProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const def = schema._zod.def;
			const { minimum, maximum } = aggregateChecks(schema);
			if (typeof minimum === "number") json.minItems = minimum;
			if (typeof maximum === "number") json.maxItems = maximum;
			json.type = "array";
			json.items = processSchema(def.element, ctx, {
				...params,
				path: [...params.path, "items"]
			});
		};
		function inputOptin(schema) {
			const def = schema._zod.def;
			if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) return inputOptin(def.out);
			if (def.type === "catch") return inputOptin(def.innerType);
			return schema._zod.optin;
		}
		const objectProcessor = (schema, ctx, _json, params) => {
			const json = _json;
			const def = schema._zod.def;
			const shape = def.shape;
			if (Object.getOwnPropertySymbols(shape).length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) return;
			json.type = "object";
			json.properties = {};
			for (const key in shape) assignProp(json.properties, key, processSchema(shape[key], ctx, {
				...params,
				path: [
					...params.path,
					"properties",
					key
				]
			}));
			const requiredKeys = [];
			for (const key of Object.keys(shape)) {
				const field = def.shape[key];
				if (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) requiredKeys.push(key);
			}
			if (requiredKeys.length > 0) json.required = requiredKeys;
			if (def.catchall?._zod.def.type === "never") json.additionalProperties = false;
			else if (!def.catchall) {
				if (ctx.io === "output") json.additionalProperties = false;
			} else if (def.catchall) json.additionalProperties = processSchema(def.catchall, ctx, {
				...params,
				path: [...params.path, "additionalProperties"]
			});
		};
		const unionProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const isExclusive = def.inclusive === false;
			const options = def.options.map((x, i) => processSchema(x, ctx, {
				...params,
				path: [
					...params.path,
					isExclusive ? "oneOf" : "anyOf",
					i
				]
			}));
			if (isExclusive) json.oneOf = options;
			else json.anyOf = options;
		};
		const intersectionProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const a = processSchema(def.left, ctx, {
				...params,
				path: [
					...params.path,
					"allOf",
					0
				]
			});
			const b = processSchema(def.right, ctx, {
				...params,
				path: [
					...params.path,
					"allOf",
					1
				]
			});
			const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
			const allOf = [...isSimpleIntersection(a) ? a.allOf : [a], ...isSimpleIntersection(b) ? b.allOf : [b]];
			json.allOf = allOf;
			ctx.intersections.push(allOf);
		};
		const nullableProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			const inner = processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			if (ctx.target === "openapi-3.0") {
				seen.ref = def.innerType;
				json.nullable = true;
			} else json.anyOf = [inner, { type: "null" }];
		};
		const nonoptionalProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
		};
		/** Round-trips a default value through JSON so the emitted schema is guaranteed to be valid JSON.
		* A BigInt has no reliable encoding, so it goes through `unrepresentable` like any other
		* unrepresentable value. Returns a sentinel when the caller must not write a default of its own. */
		const UNREPRESENTABLE_DEFAULT = Symbol();
		function serializeDefaultValue(value, schema, ctx, json, params) {
			let unrepresentable = false;
			const serialized = JSON.stringify(value, (_, val) => {
				if (typeof val !== "bigint") return val;
				unrepresentable = true;
				return null;
			});
			if (!unrepresentable) return JSON.parse(serialized);
			handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
			return UNREPRESENTABLE_DEFAULT;
		}
		const defaultProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
			if (value !== UNREPRESENTABLE_DEFAULT) json.default = value;
		};
		const prefaultProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			if (ctx.io !== "input") return;
			const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
			if (value !== UNREPRESENTABLE_DEFAULT) json._prefault = value;
		};
		const catchProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			let catchValue;
			try {
				catchValue = def.catchValue(void 0);
			} catch {
				handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
				return;
			}
			json.default = catchValue;
		};
		const pipeProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			const inIsTransform = def.in._zod.traits.has("$ZodTransform");
			const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
			processSchema(innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = innerType;
		};
		const readonlyProcessor = (schema, ctx, json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
			json.readOnly = true;
		};
		const optionalProcessor = (schema, ctx, _json, params) => {
			const def = schema._zod.def;
			processSchema(def.innerType, ctx, params);
			const seen = ctx.seen.get(schema);
			seen.ref = def.innerType;
		};
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/errors.js
		const _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
		function _lazyMethod(proto, key, make) {
			Object.defineProperty(proto, key, {
				configurable: true,
				enumerable: false,
				get() {
					const value = make(this);
					Object.defineProperty(this, key, {
						value,
						configurable: true,
						writable: true
					});
					return value;
				},
				set(value) {
					Object.defineProperty(this, key, {
						value,
						configurable: true,
						writable: true
					});
				}
			});
		}
		const initializer = (inst, issues) => {
			$ZodError.init(inst, issues);
			inst.name = "ZodError";
			const proto = Object.getPrototypeOf(inst);
			if (_installedErrorProtos.has(proto)) return;
			_installedErrorProtos.add(proto);
			_lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
			_lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
			_lazyMethod(proto, "addIssue", (self) => (issue) => {
				self.issues.push(issue);
				self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
			});
			_lazyMethod(proto, "addIssues", (self) => (issues) => {
				self.issues.push(...issues);
				self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
			});
			Object.defineProperty(proto, "isEmpty", {
				configurable: true,
				enumerable: false,
				get() {
					return this.issues.length === 0;
				}
			});
		};
		const ZodRealError = /*@__PURE__*/ $constructor("ZodError", initializer, void 0, { Parent: Error });
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/parse.js
		const parse = /* @__PURE__ */ _parse(ZodRealError);
		const parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
		const safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
		const safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
		const encode = /* @__PURE__ */ _encode(ZodRealError);
		const decode = /* @__PURE__ */ _decode(ZodRealError);
		const encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
		const decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
		const safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
		const safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
		const safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
		const safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
		// ../../../../Users/linzhihuang/Desktop/project/oil-slide/dsh-plugin/node_modules/.pnpm/zod@4.6.7/node_modules/zod/v4/classic/schemas.js
		function _ensureDefaultLocale() {
			if (!globalConfig.localeError) config(en_default());
		}
		function _ensureDefaultMemoizer() {
			if (!globalConfig.memoizer) config({ memoizer: memoizer() });
		}
		const ZodType = /*@__PURE__*/ $constructor("ZodType", (inst, def) => {
			_ensureDefaultLocale();
			$ZodType.init(inst, def);
			inst.def = def;
			inst.type = def.type;
			return inst;
		}, {
			check(...chks) {
				const def = this.def;
				return this.clone(mergeDefs(def, { checks: [...def.checks ?? [], ...chks.map((ch) => typeof ch === "function" ? { _zod: {
					check: ch,
					def: { check: "custom" },
					onattach: []
				} } : ch)] }), { parent: true });
			},
			with(...chks) {
				return this.check(...chks);
			},
			clone(def, params) {
				return clone(this, def, params);
			},
			brand() {
				return this;
			},
			register(reg, meta) {
				reg.add(this, meta);
				return this;
			},
			refine(check, params) {
				return this.check(refine(check, params));
			},
			superRefine(refinement, params) {
				return this.check(superRefine(refinement, params));
			},
			overwrite(fn) {
				return this.check(/* @__PURE__ */ _overwrite(fn));
			},
			optional() {
				return optional(this);
			},
			exactOptional() {
				return exactOptional(this);
			},
			nullable() {
				return nullable(this);
			},
			nullish() {
				return optional(nullable(this));
			},
			nonoptional(params) {
				return nonoptional(this, params);
			},
			array() {
				return array(this);
			},
			or(arg) {
				return union([this, arg]);
			},
			and(arg) {
				return intersection(this, arg);
			},
			transform(tx) {
				return pipe(this, transform(tx));
			},
			default(d) {
				return _default(this, d);
			},
			prefault(d) {
				return prefault(this, d);
			},
			catch(params) {
				return _catch(this, params);
			},
			pipe(target) {
				return pipe(this, target);
			},
			readonly() {
				return readonly(this);
			},
			describe(description) {
				const cl = this.clone();
				globalRegistry.add(cl, { description });
				return cl;
			},
			meta(...args) {
				if (args.length === 0) return globalRegistry.get(this);
				const cl = this.clone();
				globalRegistry.add(cl, args[0]);
				return cl;
			},
			isOptional() {
				return this.safeParse(void 0).success;
			},
			isNullable() {
				return this.safeParse(null).success;
			},
			apply(fn, ...args) {
				return args.length === 0 ? fn(this) : fn(this, ...args);
			},
			get "~standard"() {
				return hide(this, "~standard", {
					...standardProps(this),
					jsonSchema: {
						input: createStandardJSONSchemaMethod(this, "input"),
						output: createStandardJSONSchemaMethod(this, "output")
					}
				});
			},
			set "~standard"(value) {
				own(this, "~standard", value);
			},
			parse: function _parse(data, params) {
				return parse(this, data, params, { callee: _parse });
			},
			parseAsync: async function _parseAsync(data, params) {
				return await parseAsync(this, data, params, { callee: _parseAsync });
			},
			safeParse(data, params) {
				return safeParse(this, data, params);
			},
			async safeParseAsync(data, params) {
				return safeParseAsync(this, data, params);
			},
			get spa() {
				return this?.safeParseAsync;
			},
			set spa(value) {
				own(this, "spa", value);
			},
			validate(data, params) {
				return validate(this, data, params);
			},
			validateAsync(data, params) {
				return validateAsync$1(this, data, params);
			},
			encode: function _encode(data, params) {
				return encode(this, data, params, { callee: _encode });
			},
			decode: function _decode(data, params) {
				return decode(this, data, params, { callee: _decode });
			},
			encodeAsync: async function _encodeAsync(data, params) {
				return await encodeAsync(this, data, params, { callee: _encodeAsync });
			},
			decodeAsync: async function _decodeAsync(data, params) {
				return await decodeAsync(this, data, params, { callee: _decodeAsync });
			},
			safeEncode(data, params) {
				return safeEncode(this, data, params);
			},
			safeDecode(data, params) {
				return safeDecode(this, data, params);
			},
			async safeEncodeAsync(data, params) {
				return safeEncodeAsync(this, data, params);
			},
			async safeDecodeAsync(data, params) {
				return safeDecodeAsync(this, data, params);
			},
			toJSONSchema(params) {
				return createToJSONSchemaMethod(this, {})(params);
			},
			get description() {
				return globalRegistry.get(this)?.description;
			},
			get _def() {
				return this._zod.def;
			}
		});
		/** @internal */
		const _ZodString = /*@__PURE__*/ $constructor("_ZodString", (inst, def) => {
			$ZodString.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
		}, /*@__PURE__*/ derived({
			format: (inst) => aggregateChecks(inst).format ?? null,
			minLength: (inst) => aggregateChecks(inst).minimum ?? null,
			maxLength: (inst) => aggregateChecks(inst).maximum ?? null
		}, {
			regex(...args) {
				return this.check(/* @__PURE__ */ _regex(...args));
			},
			includes(...args) {
				return this.check(/* @__PURE__ */ _includes(...args));
			},
			startsWith(...args) {
				return this.check(/* @__PURE__ */ _startsWith(...args));
			},
			endsWith(...args) {
				return this.check(/* @__PURE__ */ _endsWith(...args));
			},
			min(...args) {
				return this.check(/* @__PURE__ */ _minLength(...args));
			},
			max(...args) {
				return this.check(/* @__PURE__ */ _maxLength(...args));
			},
			length(...args) {
				return this.check(/* @__PURE__ */ _length(...args));
			},
			nonempty(...args) {
				return this.check(/* @__PURE__ */ _minLength(1, ...args));
			},
			lowercase(params) {
				return this.check(/* @__PURE__ */ _lowercase(params));
			},
			uppercase(params) {
				return this.check(/* @__PURE__ */ _uppercase(params));
			},
			trim() {
				return this.check(/* @__PURE__ */ _trim());
			},
			normalize(...args) {
				return this.check(/* @__PURE__ */ _normalize(...args));
			},
			toLowerCase() {
				return this.check(/* @__PURE__ */ _toLowerCase());
			},
			toUpperCase() {
				return this.check(/* @__PURE__ */ _toUpperCase());
			},
			slugify() {
				return this.check(/* @__PURE__ */ _slugify());
			}
		}));
		const ZodString = /*@__PURE__*/ $constructor("ZodString", (inst, def) => {
			$ZodString.init(inst, def);
			_ZodString.init(inst, def);
		}, {
			email(params) {
				return this.check(/* @__PURE__ */ _email(ZodEmail, params));
			},
			url(params) {
				return this.check(/* @__PURE__ */ _url(ZodURL, params));
			},
			jwt(params) {
				return this.check(/* @__PURE__ */ _jwt(ZodJWT, params));
			},
			emoji(params) {
				return this.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
			},
			guid(params) {
				return this.check(/* @__PURE__ */ _guid(ZodGUID, params));
			},
			uuid(params) {
				return this.check(/* @__PURE__ */ _uuid(ZodUUID, params));
			},
			uuidv4(params) {
				return this.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
			},
			uuidv6(params) {
				return this.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
			},
			uuidv7(params) {
				return this.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
			},
			nanoid(params) {
				return this.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
			},
			cuid(params) {
				return this.check(/* @__PURE__ */ _cuid(ZodCUID, params));
			},
			cuid2(params) {
				return this.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
			},
			ulid(params) {
				return this.check(/* @__PURE__ */ _ulid(ZodULID, params));
			},
			base64(params) {
				return this.check(/* @__PURE__ */ _base64(ZodBase64, params));
			},
			base64url(params) {
				return this.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
			},
			xid(params) {
				return this.check(/* @__PURE__ */ _xid(ZodXID, params));
			},
			ksuid(params) {
				return this.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
			},
			ipv4(params) {
				return this.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
			},
			ipv6(params) {
				return this.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
			},
			cidrv4(params) {
				return this.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
			},
			cidrv6(params) {
				return this.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
			},
			e164(params) {
				return this.check(/* @__PURE__ */ _e164(ZodE164, params));
			},
			datetime(params) {
				return this.check(/* @__PURE__ */ _isoDateTime(ZodISODateTime, params));
			},
			date(params) {
				return this.check(/* @__PURE__ */ _isoDate(ZodISODate, params));
			},
			time(params) {
				return this.check(/* @__PURE__ */ _isoTime(ZodISOTime, params));
			},
			duration(params) {
				return this.check(/* @__PURE__ */ _isoDuration(ZodISODuration, params));
			}
		});
		function string(params) {
			return /* @__PURE__ */ _string(ZodString, params);
		}
		const ZodStringFormat = /*@__PURE__*/ $constructor("ZodStringFormat", (inst, def) => {
			$ZodStringFormat.init(inst, def);
			_ZodString.init(inst, def);
		});
		const ZodISODateTime = /*@__PURE__*/ $constructor("ZodISODateTime", (inst, def) => {
			$ZodISODateTime.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISODate = /*@__PURE__*/ $constructor("ZodISODate", (inst, def) => {
			$ZodISODate.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISOTime = /*@__PURE__*/ $constructor("ZodISOTime", (inst, def) => {
			$ZodISOTime.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodISODuration = /*@__PURE__*/ $constructor("ZodISODuration", (inst, def) => {
			$ZodISODuration.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodEmail = /*@__PURE__*/ $constructor("ZodEmail", (inst, def) => {
			$ZodEmail.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodGUID = /*@__PURE__*/ $constructor("ZodGUID", (inst, def) => {
			$ZodGUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodUUID = /*@__PURE__*/ $constructor("ZodUUID", (inst, def) => {
			$ZodUUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodURL = /*@__PURE__*/ $constructor("ZodURL", (inst, def) => {
			$ZodURL.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodEmoji = /*@__PURE__*/ $constructor("ZodEmoji", (inst, def) => {
			$ZodEmoji.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodNanoID = /*@__PURE__*/ $constructor("ZodNanoID", (inst, def) => {
			$ZodNanoID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		/**
		* @deprecated CUID v1 is deprecated by its authors due to information leakage
		* (timestamps embedded in the id). Use {@link ZodCUID2} instead.
		* See https://github.com/paralleldrive/cuid.
		*/
		const ZodCUID = /*@__PURE__*/ $constructor("ZodCUID", (inst, def) => {
			$ZodCUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCUID2 = /*@__PURE__*/ $constructor("ZodCUID2", (inst, def) => {
			$ZodCUID2.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodULID = /*@__PURE__*/ $constructor("ZodULID", (inst, def) => {
			$ZodULID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodXID = /*@__PURE__*/ $constructor("ZodXID", (inst, def) => {
			$ZodXID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodKSUID = /*@__PURE__*/ $constructor("ZodKSUID", (inst, def) => {
			$ZodKSUID.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodIPv4 = /*@__PURE__*/ $constructor("ZodIPv4", (inst, def) => {
			$ZodIPv4.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodIPv6 = /*@__PURE__*/ $constructor("ZodIPv6", (inst, def) => {
			$ZodIPv6.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCIDRv4 = /*@__PURE__*/ $constructor("ZodCIDRv4", (inst, def) => {
			$ZodCIDRv4.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodCIDRv6 = /*@__PURE__*/ $constructor("ZodCIDRv6", (inst, def) => {
			$ZodCIDRv6.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodBase64 = /*@__PURE__*/ $constructor("ZodBase64", (inst, def) => {
			$ZodBase64.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodBase64URL = /*@__PURE__*/ $constructor("ZodBase64URL", (inst, def) => {
			$ZodBase64URL.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodE164 = /*@__PURE__*/ $constructor("ZodE164", (inst, def) => {
			$ZodE164.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodJWT = /*@__PURE__*/ $constructor("ZodJWT", (inst, def) => {
			$ZodJWT.init(inst, def);
			ZodStringFormat.init(inst, def);
		});
		const ZodNumber = /*@__PURE__*/ $constructor("ZodNumber", (inst, def) => {
			$ZodNumber.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
			inst.isFinite = true;
		}, /*@__PURE__*/ derived({
			minValue: (inst) => {
				const { minimum, exclusiveMinimum } = aggregateChecks(inst);
				return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
			},
			maxValue: (inst) => {
				const { maximum, exclusiveMaximum } = aggregateChecks(inst);
				return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
			},
			isInt: (inst) => {
				const { isInt, multipleOf } = aggregateChecks(inst);
				return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
			},
			format: (inst) => aggregateChecks(inst).format ?? null
		}, {
			gt(value, params) {
				return this.check(/* @__PURE__ */ _gt(value, params));
			},
			gte(value, params) {
				return this.check(/* @__PURE__ */ _gte(value, params));
			},
			min(value, params) {
				return this.check(/* @__PURE__ */ _gte(value, params));
			},
			lt(value, params) {
				return this.check(/* @__PURE__ */ _lt(value, params));
			},
			lte(value, params) {
				return this.check(/* @__PURE__ */ _lte(value, params));
			},
			max(value, params) {
				return this.check(/* @__PURE__ */ _lte(value, params));
			},
			int(params) {
				return this.check(int(params));
			},
			safe(params) {
				return this.check(int(params));
			},
			positive(params) {
				return this.check(/* @__PURE__ */ _gt(0, params));
			},
			nonnegative(params) {
				return this.check(/* @__PURE__ */ _gte(0, params));
			},
			negative(params) {
				return this.check(/* @__PURE__ */ _lt(0, params));
			},
			nonpositive(params) {
				return this.check(/* @__PURE__ */ _lte(0, params));
			},
			multipleOf(value, params) {
				return this.check(/* @__PURE__ */ _multipleOf(value, params));
			},
			step(value, params) {
				return this.check(/* @__PURE__ */ _multipleOf(value, params));
			},
			finite() {
				return this;
			}
		}));
		function number(params) {
			return /* @__PURE__ */ _number(ZodNumber, params);
		}
		const ZodNumberFormat = /*@__PURE__*/ $constructor("ZodNumberFormat", (inst, def) => {
			$ZodNumberFormat.init(inst, def);
			ZodNumber.init(inst, def);
		});
		function int(params) {
			return /* @__PURE__ */ _int(ZodNumberFormat, params);
		}
		const ZodBoolean = /*@__PURE__*/ $constructor("ZodBoolean", (inst, def) => {
			$ZodBoolean.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
		});
		function boolean(params) {
			return /* @__PURE__ */ _boolean(ZodBoolean, params);
		}
		const ZodUnknown = /*@__PURE__*/ $constructor("ZodUnknown", (inst, def) => {
			$ZodUnknown.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => void 0;
		});
		function unknown() {
			return /* @__PURE__ */ _unknown(ZodUnknown);
		}
		const ZodNever = /*@__PURE__*/ $constructor("ZodNever", (inst, def) => {
			$ZodNever.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
		});
		function never(params) {
			return /* @__PURE__ */ _never(ZodNever, params);
		}
		const ZodArray = /*@__PURE__*/ $constructor("ZodArray", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodArray.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
			inst.element = def.element;
		}, {
			min(n, params) {
				return this.check(/* @__PURE__ */ _minLength(n, params));
			},
			nonempty(params) {
				return this.check(/* @__PURE__ */ _minLength(1, params));
			},
			max(n, params) {
				return this.check(/* @__PURE__ */ _maxLength(n, params));
			},
			length(n, params) {
				return this.check(/* @__PURE__ */ _length(n, params));
			},
			unwrap() {
				return this.element;
			}
		});
		function array(element, params) {
			return /* @__PURE__ */ _array(ZodArray, element, params);
		}
		const ZodObject = /*@__PURE__*/ $constructor("ZodObject", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodObjectJIT.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
			installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
		}, {
			keyof() {
				return _enum(Object.keys(this._zod.def.shape));
			},
			catchall(catchall) {
				return this.clone(mergeDefs(this._zod.def, { catchall }));
			},
			passthrough() {
				return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
			},
			loose() {
				return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
			},
			strict() {
				return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
			},
			strip() {
				return this.clone(mergeDefs(this._zod.def, { catchall: void 0 }));
			},
			extend(incoming) {
				return extend(this, incoming);
			},
			safeExtend(incoming) {
				return safeExtend(this, incoming);
			},
			merge(other) {
				return merge(this, other);
			},
			pick(mask) {
				return pick(this, mask);
			},
			omit(mask) {
				return omit(this, mask);
			},
			partial(...args) {
				return partial(ZodOptional, this, args[0]);
			},
			exactPartial(...args) {
				return partial(ZodExactOptional, this, args[0], "exactPartial");
			},
			required(...args) {
				return required(ZodNonOptional, this, args[0]);
			}
		});
		function object(shape, params) {
			const def = {
				type: "object",
				shape: shape ?? {},
				...normalizeParams(params)
			};
			return new ZodObject(def);
		}
		const ZodUnion = /*@__PURE__*/ $constructor("ZodUnion", (inst, def) => {
			$ZodUnion.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
			inst.options = def.options;
		});
		function union(options, params) {
			return new ZodUnion({
				type: "union",
				options,
				...normalizeParams(params)
			});
		}
		const ZodIntersection = /*@__PURE__*/ $constructor("ZodIntersection", (inst, def) => {
			$ZodIntersection.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
		});
		function intersection(left, right) {
			return new ZodIntersection({
				type: "intersection",
				left,
				right
			});
		}
		const ZodEnum = /*@__PURE__*/ $constructor("ZodEnum", (inst, def) => {
			$ZodEnum.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
			inst.enum = def.entries;
			inst.options = [...inst._zod.values];
			const keys = new Set(Object.keys(def.entries));
			inst.extract = (values, params) => {
				const newEntries = {};
				for (const value of values) if (keys.has(value)) newEntries[value] = def.entries[value];
				else throw new Error(`Key ${value} not found in enum`);
				return new ZodEnum({
					...def,
					checks: [],
					...normalizeParams(params),
					entries: newEntries
				});
			};
			inst.exclude = (values, params) => {
				const newEntries = { ...def.entries };
				for (const value of values) if (keys.has(value)) delete newEntries[value];
				else throw new Error(`Key ${value} not found in enum`);
				return new ZodEnum({
					...def,
					checks: [],
					...normalizeParams(params),
					entries: newEntries
				});
			};
		});
		function _enum(values, params) {
			const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
			return new ZodEnum({
				type: "enum",
				entries,
				...normalizeParams(params)
			});
		}
		const ZodTransform = /*@__PURE__*/ $constructor("ZodTransform", (inst, def) => {
			_ensureDefaultMemoizer();
			$ZodTransform.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
			inst._zod.parse = (payload, _ctx) => {
				if (_ctx.direction === "backward") throw new $ZodEncodeError(inst.constructor.name);
				payload.addIssue = (issue$1) => {
					if (typeof issue$1 === "string") payload.issues.push(issue(issue$1, payload.value, def));
					else {
						const _issue = issue$1;
						if (_issue.fatal) _issue.continue = false;
						_issue.code ?? (_issue.code = "custom");
						if (!("input" in _issue)) _issue.input = payload.value;
						_issue.inst ?? (_issue.inst = inst);
						payload.issues.push(issue(_issue));
					}
				};
				const output = def.transform(payload.value, payload);
				if (output instanceof Promise) return output.then((output) => {
					payload.value = output;
					return payload;
				});
				payload.value = output;
				return payload;
			};
		});
		function transform(fn) {
			return new ZodTransform({
				type: "transform",
				transform: fn
			});
		}
		const ZodOptional = /*@__PURE__*/ $constructor("ZodOptional", (inst, def) => {
			$ZodOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function optional(innerType) {
			return new ZodOptional({
				type: "optional",
				innerType
			});
		}
		const ZodExactOptional = /*@__PURE__*/ $constructor("ZodExactOptional", (inst, def) => {
			$ZodExactOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function exactOptional(innerType) {
			return new ZodExactOptional({
				type: "optional",
				innerType
			});
		}
		const ZodNullable = /*@__PURE__*/ $constructor("ZodNullable", (inst, def) => {
			$ZodNullable.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function nullable(innerType) {
			return new ZodNullable({
				type: "nullable",
				innerType
			});
		}
		const ZodDefault = /*@__PURE__*/ $constructor("ZodDefault", (inst, def) => {
			$ZodDefault.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
			inst.removeDefault = inst.unwrap;
		});
		function _default(innerType, defaultValue) {
			return new ZodDefault({
				type: "default",
				innerType,
				get defaultValue() {
					return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
				}
			});
		}
		const ZodPrefault = /*@__PURE__*/ $constructor("ZodPrefault", (inst, def) => {
			$ZodPrefault.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function prefault(innerType, defaultValue) {
			return new ZodPrefault({
				type: "prefault",
				innerType,
				get defaultValue() {
					return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
				}
			});
		}
		const ZodNonOptional = /*@__PURE__*/ $constructor("ZodNonOptional", (inst, def) => {
			$ZodNonOptional.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function nonoptional(innerType, params) {
			return new ZodNonOptional({
				type: "nonoptional",
				innerType,
				...normalizeParams(params)
			});
		}
		const ZodCatch = /*@__PURE__*/ $constructor("ZodCatch", (inst, def) => {
			$ZodCatch.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
			inst.removeCatch = inst.unwrap;
		});
		function _catch(innerType, catchValue) {
			return new ZodCatch({
				type: "catch",
				innerType,
				catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
			});
		}
		const ZodPipe = /*@__PURE__*/ $constructor("ZodPipe", (inst, def) => {
			$ZodPipe.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
			inst.in = def.in;
			inst.out = def.out;
		});
		function pipe(in_, out) {
			return new ZodPipe({
				type: "pipe",
				in: in_,
				out
			});
		}
		const ZodReadonly = /*@__PURE__*/ $constructor("ZodReadonly", (inst, def) => {
			$ZodReadonly.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
			inst.unwrap = () => inst._zod.def.innerType;
		});
		function readonly(innerType) {
			return new ZodReadonly({
				type: "readonly",
				innerType
			});
		}
		const ZodCustom = /*@__PURE__*/ $constructor("ZodCustom", (inst, def) => {
			$ZodCustom.init(inst, def);
			ZodType.init(inst, def);
			inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
		});
		function refine(fn, _params = {}) {
			return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
		}
		function superRefine(fn, params) {
			return /* @__PURE__ */ _superRefine(fn, params);
		}
		// src/shared/schemas.ts
		const emptyRequestSchema = object({});
		const brandAssetsResultSchema = object({
			markDataUrl: string(),
			emptyDeckCobaltDataUrl: string().default("")
		});
		const deckSlideInfoSchema = object({
			name: string(),
			relPath: string(),
			label: string(),
			slideNumber: number().nullable(),
			kind: _enum([
				"slide",
				"overview",
				"verify",
				"explore"
			]),
			sizeBytes: number(),
			mtimeMs: number()
		});
		const deckSummarySchema = object({
			id: string(),
			name: string(),
			relPath: string(),
			absPath: string(),
			slides: array(deckSlideInfoSchema),
			exploreSlides: array(deckSlideInfoSchema).default([]),
			overview: deckSlideInfoSchema.nullable(),
			verifyImages: array(deckSlideInfoSchema),
			htmlRelPath: string().nullable(),
			pptxRelPath: string().nullable(),
			htmlUpdatedAt: string().nullable(),
			pptxUpdatedAt: string().nullable(),
			pptxStale: boolean(),
			updatedAt: string()
		});
		const scanDecksRequestSchema = object({ workspaceRoot: string().optional() });
		const scanDecksResultSchema = object({
			workspaceRoot: string().nullable(),
			decks: array(deckSummarySchema)
		});
		const deckHtmlPreviewRequestSchema = object({
			workspaceRoot: string().optional(),
			deckRelPath: string()
		});
		const deckHtmlPreviewResultSchema = object({
			found: boolean(),
			deckRelPath: string(),
			htmlRelPath: string(),
			slideCount: number(),
			html: string(),
			error: string().optional()
		});
		const workspaceImageRequestSchema = object({
			workspaceRoot: string().optional(),
			relPath: string().min(1),
			maxWidth: number().int().min(64).max(4096).optional(),
			quality: number().int().min(40).max(100).optional()
		});
		const workspaceImageResultSchema = object({
			found: boolean(),
			relPath: string(),
			mime: string(),
			dataUrl: string(),
			error: string().optional()
		});
		const compileDeckPptxRequestSchema = object({
			workspaceRoot: string().optional(),
			deckRelPath: string(),
			outRelPath: string().optional()
		});
		const compileDeckPptxResultSchema = object({
			ok: boolean(),
			deckRelPath: string(),
			htmlPath: string(),
			outPath: string(),
			pptxRelPath: string(),
			durationMs: number(),
			stdout: string(),
			stderr: string(),
			error: string().optional()
		});
		const doctorRequestSchema = object({ workspaceRoot: string().optional() });
		const doctorCheckSchema = object({
			id: string(),
			label: string(),
			status: _enum([
				"ok",
				"warn",
				"missing"
			]),
			detail: string(),
			fixHint: string().optional()
		});
		const previewSignalSchema = object({
			seq: number(),
			deckRelPath: string().nullable(),
			tab: _enum([
				"auto",
				"canvas",
				"reference"
			]),
			workspaceRoot: string().nullable(),
			emittedAt: string()
		});
		const waitPreviewSignalRequestSchema = object({
			afterSeq: number().int().min(-1),
			timeoutMs: number().int().min(100).max(3e4).optional()
		});
		const waitPreviewSignalResultSchema = object({
			changed: boolean(),
			seq: number(),
			signal: previewSignalSchema.nullable()
		});
		const doctorReportSchema = object({
			ok: boolean(),
			pythonBin: string().nullable(),
			skillDir: string(),
			checks: array(doctorCheckSchema)
		});
		// src/shared/remote-contract.ts
		const PACKAGE_NAME = "dsh-oil-slide";
		const REMOTE_NAMESPACE = "oilSlide";
		function codec(typeSymbol, schema) {
			return {
				mode: "strict",
				typeSymbol,
				create: () => schema
			};
		}
		function jsonParam(name, typeSymbol, schema) {
			return {
				name,
				wire: name,
				source: "json",
				codec: codec(typeSymbol, schema)
			};
		}
		function invocation(method, request, result) {
			return {
				id: `${PACKAGE_NAME}#${REMOTE_NAMESPACE}/${method}`,
				service: REMOTE_NAMESPACE,
				namespace: REMOTE_NAMESPACE,
				method,
				invocation: { kind: "direct" },
				parameters: [jsonParam("request", `${PACKAGE_NAME}#${method}Request`, request)],
				cancellation: { parameter: "signal" },
				result: codec(`${PACKAGE_NAME}#${method}Result`, result),
				sourceLocation: {
					file: "src/host/service.ts",
					line: 1,
					column: 1
				}
			};
		}
		// src/shared/remote.ts
		const TYPERT_REMOTE = {
			package: PACKAGE_NAME,
			descriptors: [
				invocation("getBrandAssets", emptyRequestSchema, brandAssetsResultSchema),
				invocation("scanDecks", scanDecksRequestSchema, scanDecksResultSchema),
				invocation("getDeckHtmlPreview", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema),
				invocation("getStandaloneDeckHtml", deckHtmlPreviewRequestSchema, deckHtmlPreviewResultSchema),
				invocation("getWorkspaceImageDataUrl", workspaceImageRequestSchema, workspaceImageResultSchema),
				invocation("compileDeckPptx", compileDeckPptxRequestSchema, compileDeckPptxResultSchema),
				invocation("runDoctor", doctorRequestSchema, doctorReportSchema),
				invocation("waitForPreviewSignal", waitPreviewSignalRequestSchema, waitPreviewSignalResultSchema)
			]
		};
		// src/client/i18n.ts
		function resolveUiLocale(raw) {
			const normalized = (raw ?? "").trim().toLowerCase();
			if (normalized.startsWith("en")) return "en";
			if (normalized.startsWith("zh")) return "zh";
			if (typeof navigator !== "undefined" && typeof navigator.language === "string") return navigator.language.toLowerCase().startsWith("en") ? "en" : "zh";
			return "zh";
		}
		const MESSAGES = {
			zh: {
				guideDesc: "16:9 演示文稿画布预览、设计稿画廊、离线 HTML 与原生 PPTX 导出",
				tabDrafts: "设计稿",
				tabSlides: "幻灯片",
				viewSwitchAria: "视图切换",
				compareDraft: "对比设计稿",
				exitCompare: "退出对比",
				compareSplit: "拉帘对比",
				compareFull: "整页设计稿",
				compareModeAria: "对比模式",
				compareEmpty: "本页暂无对应设计稿",
				draftBadge: "设计稿 · P{page}",
				htmlBadge: "HTML 幻灯片 · P{page}",
				exportHtml: "导出网页",
				exportingHtml: "导出中…",
				exportPptx: "导出 PPTX",
				openPptx: "查看 PPTX",
				exportingPptx: "导出中…",
				fullscreen: "全屏查看",
				exitFullscreen: "退出全屏",
				refresh: "刷新画稿",
				prevSlide: "上一页",
				nextSlide: "下一页",
				prevImage: "上一张",
				nextImage: "下一张",
				close: "关闭",
				closeLightbox: "关闭大图",
				editSlide: "修改此页",
				editSlideTooltip: "在左侧对话中修改当前页",
				copy: "复制",
				copied: "已复制",
				slideLabel: "第 {page} 页",
				slideAlt: "第 {page} 页设计稿",
				slideThumbAlt: "第 {page} 页缩略图",
				canvasIframeTitle: "Oil Slide HTML 画布",
				copySnippet: "第 {page} 页 · 设计稿引用",
				deckCount: "共 {count} 页设计稿",
				overviewLabel: "2×2 总览",
				explorePoolTitle: "项目探索素材池（{count} 张 · AI 可随时复用到其他页）",
				exploreOption: "方案 {idx}",
				exploreLightboxLabel: "探索素材 {idx} · {name}",
				galleryEmptyTitle: "设计稿还在路上呢",
				galleryEmptyDesc: "在左侧聊聊你的想法，我会先把整套视觉稿画出来摆在这里给你看。",
				htmlMissing: "未找到可预览的 HTML 画布",
				htmlLoadFailed: "加载 HTML 画布失败",
				emptyHeading: "第一页，从这里开始",
				emptyDesc: "在左侧说说主题或丢份资料，定调封面会先画在这里。",
				statusIdle: "等待开始",
				step1Title: "定调封面",
				step1Desc: "按品牌与主题匹配画风",
				step2Title: "整套视觉稿",
				step2Desc: "每页都能放大或单页重画",
				step3Title: "画布预览",
				step3Desc: "逐页浏览并导出网页与 PPTX",
				toastRefreshFail: "刷新画稿失败",
				toastOpenedPptx: "已打开 {path}",
				toastReadyPptx: "PPTX 已就绪：{path}",
				toastExportedPptx: "已导出 {path}",
				toastExportPptxFail: "导出 PPTX 失败",
				toastExportHtmlDone: "离线 HTML 打包好啦",
				toastExportHtmlFail: "导出 HTML 失败",
				toastEditPrefilled: "已定位到第 {page} 页，可直接输入修改意见",
				toastEditCopied: "已复制「第 {page} 页」修改前缀",
				toastCopiedRef: "已复制第 {page} 页引用",
				editPromptWithPath: "第 {page} 页（{path}）：",
				editPromptPlain: "第 {page} 页："
			},
			en: {
				guideDesc: "16:9 slide canvas preview, design draft gallery, offline HTML, and native PPTX export",
				tabDrafts: "Drafts",
				tabSlides: "Slides",
				viewSwitchAria: "View switcher",
				compareDraft: "Compare Draft",
				exitCompare: "Exit Compare",
				compareSplit: "Split",
				compareFull: "Full Draft",
				compareModeAria: "Compare mode",
				compareEmpty: "No matching draft for this slide",
				draftBadge: "Draft · P{page}",
				htmlBadge: "HTML Slide · P{page}",
				exportHtml: "Export HTML",
				exportingHtml: "Exporting…",
				exportPptx: "Export PPTX",
				openPptx: "Open PPTX",
				exportingPptx: "Exporting…",
				fullscreen: "Fullscreen",
				exitFullscreen: "Exit Fullscreen",
				refresh: "Refresh decks",
				prevSlide: "Previous slide",
				nextSlide: "Next slide",
				prevImage: "Previous image",
				nextImage: "Next image",
				close: "Close",
				closeLightbox: "Close lightbox",
				editSlide: "Edit slide",
				editSlideTooltip: "Prefill the composer to revise this slide",
				copy: "Copy",
				copied: "Copied",
				slideLabel: "Slide {page}",
				slideAlt: "Slide {page} draft",
				slideThumbAlt: "Slide {page} thumbnail",
				canvasIframeTitle: "Oil Slide HTML Canvas",
				copySnippet: "Slide {page} · Design draft reference",
				deckCount: "{count} design drafts",
				overviewLabel: "2×2 Overview",
				explorePoolTitle: "Project Exploration Pool ({count} · reusable on any slide)",
				exploreOption: "Opt {idx}",
				exploreLightboxLabel: "Exploration {idx} · {name}",
				galleryEmptyTitle: "Design drafts are on the way",
				galleryEmptyDesc: "Share your topic or files on the left to generate design drafts here.",
				htmlMissing: "No previewable HTML canvas found",
				htmlLoadFailed: "Failed to load HTML canvas",
				emptyHeading: "Your first slide starts here",
				emptyDesc: "Share a topic or drop files on the left—the cover direction will appear here first.",
				statusIdle: "Waiting to begin",
				step1Title: "Cover Direction",
				step1Desc: "Match art direction to your brand and topic",
				step2Title: "Visual Drafts",
				step2Desc: "Zoom any slide or redraw individual pages",
				step3Title: "Live Canvas",
				step3Desc: "Browse slides and export HTML or native PPTX",
				toastRefreshFail: "Failed to refresh decks",
				toastOpenedPptx: "Opened {path}",
				toastReadyPptx: "PPTX ready: {path}",
				toastExportedPptx: "Exported {path}",
				toastExportPptxFail: "Failed to export PPTX",
				toastExportHtmlDone: "Standalone HTML downloaded",
				toastExportHtmlFail: "Failed to export HTML",
				toastEditPrefilled: "Prefilled Slide {page} in composer",
				toastEditCopied: "Copied Slide {page} prompt prefix",
				toastCopiedRef: "Copied Slide {page} reference",
				editPromptWithPath: "Slide {page} ({path}): ",
				editPromptPlain: "Slide {page}: "
			}
		};
		function tUi(locale, key, params) {
			let template = (MESSAGES[locale] ?? MESSAGES.zh)[key] ?? MESSAGES.zh[key];
			if (params !== void 0) for (const [k, v] of Object.entries(params)) template = template.replaceAll(`{${k}}`, String(v));
			return template;
		}
		// src/client/icons.tsx
		/**
		* Crisp Oil Slide mark for the DSH right-sidebar tab chip and guide entry.
		*/
		function OilSlideIcon({ size = 16, className }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 24 24",
				fill: "none",
				xmlns: "http://www.w3.org/2000/svg",
				className,
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2.25",
						y: "4.25",
						width: "19.5",
						height: "13.5",
						rx: "2.6",
						fill: "#F7F8FA",
						stroke: "#3A83EF",
						strokeWidth: "1.75"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M4.8 14.3C7.2 11.4 9.5 10.6 12.2 12.2C14.7 13.7 16.9 12.4 19.2 9.8",
						stroke: "#3A83EF",
						strokeWidth: "1.85",
						strokeLinecap: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "8.2",
						cy: "8.4",
						r: "1.35",
						fill: "#3A83EF"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M9.5 20.25H14.5",
						stroke: "#3A83EF",
						strokeWidth: "1.75",
						strokeLinecap: "round"
					})
				]
			});
		}
		function RefreshIcon({ size = 14, className }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				className,
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M13.2 8A5.2 5.2 0 1 1 11.6 4.25M13.2 2.8v2.6h-2.6",
					stroke: "currentColor",
					strokeWidth: "1.4",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function ChevronLeftIcon({ size = 15 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M10 3.5L5.5 8L10 12.5",
					stroke: "currentColor",
					strokeWidth: "1.5",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function ChevronRightIcon({ size = 15 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M6 3.5L10.5 8L6 12.5",
					stroke: "currentColor",
					strokeWidth: "1.5",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function ChevronDownIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M4.25 6.25L8 10L11.75 6.25",
					stroke: "currentColor",
					strokeWidth: "1.4",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function DownloadIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M8 2.5V10.2M8 10.2L5.2 7.4M8 10.2L10.8 7.4M3 12.8H13",
					stroke: "currentColor",
					strokeWidth: "1.35",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function CopyIcon({ size = 12 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "5.5",
					y: "5.5",
					width: "7.5",
					height: "7.5",
					rx: "1.5",
					stroke: "currentColor",
					strokeWidth: "1.3"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M3.5 10.5H3a1.5 1.5 0 0 1-1.5-1.5V3A1.5 1.5 0 0 1 3 1.5h6A1.5 1.5 0 0 1 10.5 3v.5",
					stroke: "currentColor",
					strokeWidth: "1.3",
					strokeLinecap: "round"
				})]
			});
		}
		function CheckIcon({ size = 12 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M3.5 8.5L6.5 11.5L12.5 4.5",
					stroke: "currentColor",
					strokeWidth: "1.5",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function PencilIcon({ size = 12 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M11.4 2.6a1.4 1.4 0 0 1 2 2L5.2 12.8l-2.8.8.8-2.8L11.4 2.6Z",
					stroke: "currentColor",
					strokeWidth: "1.3",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function CloseIcon({ size = 16 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M4 4L12 12M12 4L4 12",
					stroke: "currentColor",
					strokeWidth: "1.5",
					strokeLinecap: "round"
				})
			});
		}
		function GridIcon({ size = 12 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2.2",
						y: "2.2",
						width: "4.6",
						height: "4.6",
						rx: "1",
						stroke: "currentColor",
						strokeWidth: "1.3"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "9.2",
						y: "2.2",
						width: "4.6",
						height: "4.6",
						rx: "1",
						stroke: "currentColor",
						strokeWidth: "1.3"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2.2",
						y: "9.2",
						width: "4.6",
						height: "4.6",
						rx: "1",
						stroke: "currentColor",
						strokeWidth: "1.3"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "9.2",
						y: "9.2",
						width: "4.6",
						height: "4.6",
						rx: "1",
						stroke: "currentColor",
						strokeWidth: "1.3"
					})
				]
			});
		}
		function MaximizeIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M10 2.5h3.5V6M6 13.5H2.5V10M13.5 2.5L9.5 6.5M2.5 13.5l4-4",
					stroke: "currentColor",
					strokeWidth: "1.35",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function MinimizeIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M9.5 6.5H13V3M6.5 9.5H3V13M13.5 2.5L9.5 6.5M2.5 13.5l4-4",
					stroke: "currentColor",
					strokeWidth: "1.35",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function ColumnsIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
					x: "2",
					y: "2.5",
					width: "12",
					height: "11",
					rx: "1.8",
					stroke: "currentColor",
					strokeWidth: "1.35"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M8 2.5V13.5",
					stroke: "currentColor",
					strokeWidth: "1.35"
				})]
			});
		}
		function EyeIcon({ size = 12 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M1.8 8C3.2 5.2 5.4 3.8 8 3.8C10.6 3.8 12.8 5.2 14.2 8C12.8 10.8 10.6 12.2 8 12.2C5.4 12.2 3.2 10.8 1.8 8Z",
					stroke: "currentColor",
					strokeWidth: "1.3",
					strokeLinejoin: "round"
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					cx: "8",
					cy: "8",
					r: "1.9",
					stroke: "currentColor",
					strokeWidth: "1.3"
				})]
			});
		}
		function MoveHorizontalIcon({ size = 15 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M5 5.2L2.2 8L5 10.8M11 5.2L13.8 8L11 10.8M2.6 8H13.4",
					stroke: "currentColor",
					strokeWidth: "1.45",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function ImageIcon({ size = 14 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: "2",
						y: "2.5",
						width: "12",
						height: "11",
						rx: "2",
						stroke: "currentColor",
						strokeWidth: "1.3"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
						cx: "5.6",
						cy: "6",
						r: "1.15",
						fill: "currentColor"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M2.5 11.4L5.9 8.2L8.6 10.7L10.8 8.7L13.6 11.4",
						stroke: "currentColor",
						strokeWidth: "1.3",
						strokeLinecap: "round",
						strokeLinejoin: "round"
					})
				]
			});
		}
		function CodeIcon({ size = 14 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
					d: "M5.2 4.6L2.2 8L5.2 11.4M10.8 4.6L13.8 8L10.8 11.4M9.1 3.4L6.9 12.6",
					stroke: "currentColor",
					strokeWidth: "1.35",
					strokeLinecap: "round",
					strokeLinejoin: "round"
				})
			});
		}
		function FileOutputIcon({ size = 13 }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M9.5 2.2H4.2A1.4 1.4 0 0 0 2.8 3.6V12.4A1.4 1.4 0 0 0 4.2 13.8H11.4A1.4 1.4 0 0 0 12.8 12.4V5.6L9.5 2.2Z",
						stroke: "currentColor",
						strokeWidth: "1.3",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M9.4 2.3V5.7H12.7",
						stroke: "currentColor",
						strokeWidth: "1.3",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M6.2 9.4H11.6M9.6 7.4L11.6 9.4L9.6 11.4",
						stroke: "currentColor",
						strokeWidth: "1.3",
						strokeLinecap: "round",
						strokeLinejoin: "round"
					})
				]
			});
		}
		// src/client/imageCache.ts
		const MAX_IMAGE_CACHE_ENTRIES = 64;
		const imageDataUrlCache = /* @__PURE__ */ new Map();
		function buildImageCacheKey(workspaceRoot, relPath, mtimeMs, variant = "full") {
			return `${workspaceRoot ?? ""}:${relPath}:${mtimeMs}:${variant}`;
		}
		function getCachedImageDataUrl(key) {
			const hit = imageDataUrlCache.get(key);
			if (hit !== void 0) {
				imageDataUrlCache.delete(key);
				imageDataUrlCache.set(key, hit);
			}
			return hit;
		}
		function setCachedImageDataUrl(key, dataUrl) {
			imageDataUrlCache.delete(key);
			imageDataUrlCache.set(key, dataUrl);
			while (imageDataUrlCache.size > MAX_IMAGE_CACHE_ENTRIES) {
				const oldest = imageDataUrlCache.keys().next().value;
				if (oldest === void 0) break;
				imageDataUrlCache.delete(oldest);
			}
		}
		// src/client/CanvasPreview.tsx
		const DEFAULT_CANVAS_W = 1920;
		const DEFAULT_CANVAS_H = 1080;
		const STUDIO_THUMB_H = 58;
		const STUDIO_THUMB_W = 104;
		function buildStageOverrideCss(canvasW, canvasH) {
			return `
html, body {
  width: ${canvasW}px !important;
  height: ${canvasH}px !important;
  margin: 0 !important;
  padding: 0 !important;
  overflow: hidden !important;
}
.viewport, .deck-viewport {
  position: relative !important;
  inset: 0 !important;
  width: ${canvasW}px !important;
  height: ${canvasH}px !important;
  overflow: hidden !important;
  display: block !important;
}
.deck-stage, #stage {
  position: relative !important;
  left: 0 !important;
  top: 0 !important;
  width: ${canvasW}px !important;
  height: ${canvasH}px !important;
  transform: none !important;
  box-shadow: none !important;
}
.deck-controls, .deck-nav, .slide-nav, .nav-controls, .controls, .nav-pill, .deck-hud, .hud {
  display: none !important;
}
`;
		}
		function buildThumbOverrideCss(canvasW, canvasH) {
			return `${buildStageOverrideCss(canvasW, canvasH)}
html, body {
  pointer-events: none !important;
  user-select: none !important;
}
.slide {
  display: block !important;
  position: absolute !important;
  inset: 0 !important;
  width: ${canvasW}px !important;
  height: ${canvasH}px !important;
  opacity: 1 !important;
  visibility: visible !important;
  transform: none !important;
  animation: none !important;
  transition: none !important;
}
`;
		}
		function parseCanvasSize(doc) {
			const match = (doc.body?.getAttribute("data-canvas") ?? "").match(/^(\d{3,4})x(\d{3,4})$/i);
			if (match !== null) {
				const w = Number.parseInt(match[1] ?? "", 10);
				const h = Number.parseInt(match[2] ?? "", 10);
				if (w >= 400 && w <= 4096 && h >= 400 && h <= 4096) return {
					width: w,
					height: h
				};
			}
			return {
				width: DEFAULT_CANVAS_W,
				height: DEFAULT_CANVAS_H
			};
		}
		function escapeAttr(val) {
			return val.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
		}
		function resolveSlideBg(doc, slide) {
			const dataBg = slide.getAttribute("data-bg");
			if (dataBg !== null && dataBg.startsWith("#")) return dataBg;
			const computed = doc.defaultView?.getComputedStyle(slide).backgroundColor;
			if (computed !== void 0 && computed !== "" && computed !== "rgba(0, 0, 0, 0)") return computed;
			return "#F7F8FA";
		}
		function buildThumbSnapshot(doc, canvasW, canvasH) {
			const slides = Array.from(doc.querySelectorAll(".slide"));
			if (slides.length === 0) return {
				docs: [],
				bgs: []
			};
			const headParts = ["<meta charset=\"utf-8\" />"];
			for (const node of Array.from(doc.head?.children ?? [])) if (node.tagName.toLowerCase() === "style" && !node.hasAttribute("data-oil-preview-override")) headParts.push(`<style>${node.textContent ?? ""}</style>`);
			headParts.push(`<style>${buildThumbOverrideCss(canvasW, canvasH)}</style>`);
			const headMarkup = headParts.join("\n");
			const stageEl = doc.getElementById("stage") ?? doc.querySelector(".deck-stage");
			const stageClass = stageEl?.className || "deck-stage";
			const stageIdAttr = stageEl?.id ? ` id="${escapeAttr(stageEl.id)}"` : "";
			const docs = [];
			const bgs = [];
			for (const slide of slides) {
				const bg = resolveSlideBg(doc, slide);
				const clone = slide.cloneNode(true);
				clone.classList.add("is-active");
				clone.classList.add("active");
				clone.querySelectorAll("script, iframe, object, embed").forEach((n) => n.remove());
				docs.push(`<!DOCTYPE html><html><head>${headMarkup}</head><body class="capture-mode" style="background:${escapeAttr(bg)}"><div class="viewport"><div${stageIdAttr} class="${escapeAttr(stageClass)}">${clone.outerHTML}</div></div></body></html>`);
				bgs.push(bg);
			}
			return {
				docs,
				bgs
			};
		}
		function matchRefSlideForPage(slides, pageNum) {
			if (slides.length === 0) return null;
			const byNum = slides.find((s) => s.slideNumber === pageNum);
			if (byNum !== void 0) return byNum;
			const slidePat = new RegExp(`(?:^|[^0-9])(?:s|slide)?0?${pageNum}(?:[^0-9]|$)`, "i");
			return slides.find((s) => slidePat.test(s.name.replace(/\.[^.]+$/, ""))) ?? slides[pageNum - 1] ?? null;
		}
		const SUPPORTS_BLOB_URL = typeof URL !== "undefined" && typeof URL.createObjectURL === "function";
		function useHtmlBlobUrl(html) {
			const [entry, setEntry] = (0, react.useState)(null);
			(0, react.useEffect)(() => {
				if (html === "" || !SUPPORTS_BLOB_URL) {
					setEntry(null);
					return;
				}
				const blob = new Blob([html], { type: "text/html;charset=utf-8" });
				const nextUrl = URL.createObjectURL(blob);
				setEntry({
					html,
					url: nextUrl
				});
				return () => {
					URL.revokeObjectURL(nextUrl);
				};
			}, [html]);
			return entry !== null && entry.html === html ? entry.url : null;
		}
		function ThumbTile({ index, locale, isActive, thumbDoc, bg, canvasW, canvasH, thumbW, thumbH, shouldEagerMount, scrollRootRef, onSelect, buttonRef }) {
			const localRef = (0, react.useRef)(null);
			const [visible, setVisible] = (0, react.useState)(shouldEagerMount);
			(0, react.useEffect)(() => {
				if (shouldEagerMount) {
					setVisible(true);
					return;
				}
				const el = localRef.current;
				if (el === null || typeof IntersectionObserver === "undefined") {
					setVisible(true);
					return;
				}
				const observer = new IntersectionObserver((entries) => {
					const isInView = entries.some((e) => e.isIntersecting);
					setVisible(isInView);
				}, {
					root: scrollRootRef.current,
					rootMargin: "96px"
				});
				observer.observe(el);
				return () => observer.disconnect();
			}, [shouldEagerMount, scrollRootRef]);
			const thumbBlobUrl = useHtmlBlobUrl(visible && thumbDoc !== void 0 ? thumbDoc : "");
			const thumbScale = thumbW / canvasW;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
				ref: (el) => {
					localRef.current = el;
					buttonRef(el);
				},
				type: "button",
				className: "os-thumb-btn",
				"data-active": isActive ? "true" : "false",
				"data-testid": `slide-pager-dot-${index}`,
				"aria-current": isActive ? "page" : void 0,
				"aria-label": tUi(locale, "slideLabel", { page: index + 1 }),
				onClick: onSelect,
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "os-thumb-viewport",
					style: {
						width: `${thumbW}px`,
						height: `${thumbH}px`,
						backgroundColor: bg
					},
					children: visible && thumbDoc !== void 0 && (!SUPPORTS_BLOB_URL || thumbBlobUrl !== null) ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("iframe", {
						sandbox: "allow-same-origin",
						"aria-hidden": "true",
						tabIndex: -1,
						title: tUi(locale, "slideThumbAlt", { page: index + 1 }),
						...SUPPORTS_BLOB_URL && thumbBlobUrl !== null ? { src: thumbBlobUrl } : { srcDoc: thumbDoc },
						className: "os-thumb-iframe",
						style: {
							width: `${canvasW}px`,
							height: `${canvasH}px`,
							transform: `scale(${thumbScale})`
						}
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "os-thumb-placeholder",
						children: String(index + 1).padStart(2, "0")
					})
				})
			});
		}
		/**
		* Studio-matched HtmlCanvasEditor stage + SlideThumbStrip + light Draft Compare + fullscreen theater.
		*/
		function CanvasPreview({ face, locale, deck, workspaceRoot, refreshNonce, isActive = true, compareDraft = false, onCompareDraftChange, isFullscreen = false, onExitFullscreen, onSlideCountChange, onEditSlidePrompt }) {
			const stageRef = (0, react.useRef)(null);
			const frameRef = (0, react.useRef)(null);
			const iframeRef = (0, react.useRef)(null);
			const nativeFsEnteredRef = (0, react.useRef)(false);
			const stripScrollRef = (0, react.useRef)(null);
			const thumbBtnRefs = (0, react.useRef)([]);
			const fetchedRefKeys = (0, react.useRef)(/* @__PURE__ */ new Set());
			const [stageSize, setStageSize] = (0, react.useState)({
				width: 640,
				height: 480
			});
			const [canvasDim, setCanvasDim] = (0, react.useState)({
				width: DEFAULT_CANVAS_W,
				height: DEFAULT_CANVAS_H
			});
			const [htmlDoc, setHtmlDoc] = (0, react.useState)("");
			const [loading, setLoading] = (0, react.useState)(true);
			const [iframeReady, setIframeReady] = (0, react.useState)(false);
			const [slideCount, setSlideCount] = (0, react.useState)(0);
			const [activeIdx, setActiveIdx] = (0, react.useState)(0);
			const [slideBg, setSlideBg] = (0, react.useState)("#F7F8FA");
			const [thumbDocs, setThumbDocs] = (0, react.useState)([]);
			const [thumbBgs, setThumbBgs] = (0, react.useState)([]);
			const [errorMsg, setErrorMsg] = (0, react.useState)(null);
			const [compareMode, setCompareMode] = (0, react.useState)("split");
			const [splitPct, setSplitPct] = (0, react.useState)(50);
			const [isDraggingSplit, setIsDraggingSplit] = (0, react.useState)(false);
			const [refImageMap, setRefImageMap] = (0, react.useState)({});
			const stageBlobUrl = useHtmlBlobUrl(htmlDoc);
			(0, react.useEffect)(() => {
				onSlideCountChange?.(slideCount);
			}, [slideCount, onSlideCountChange]);
			(0, react.useEffect)(() => {
				if (!isActive) return;
				const el = stageRef.current;
				if (el === null) return;
				const measure = () => {
					const rect = el.getBoundingClientRect();
					if (rect.width > 0 && rect.height > 0) setStageSize((prev) => prev.width === rect.width && prev.height === rect.height ? prev : {
						width: rect.width,
						height: rect.height
					});
				};
				measure();
				if (typeof ResizeObserver === "undefined") return;
				const ro = new ResizeObserver(measure);
				ro.observe(el);
				return () => ro.disconnect();
			}, [isActive]);
			(0, react.useEffect)(() => {
				setActiveIdx(0);
				setCanvasDim({
					width: DEFAULT_CANVAS_W,
					height: DEFAULT_CANVAS_H
				});
				setRefImageMap({});
				fetchedRefKeys.current.clear();
			}, [deck.relPath, workspaceRoot]);
			const matchedRefSlide = (0, react.useMemo)(() => matchRefSlideForPage(deck.slides ?? [], activeIdx + 1), [deck.slides, activeIdx]);
			(0, react.useEffect)(() => {
				if (!isActive || !compareDraft || matchedRefSlide === null) return;
				const fullKey = buildImageCacheKey(workspaceRoot, matchedRefSlide.relPath, matchedRefSlide.mtimeMs, "full");
				if (fetchedRefKeys.current.has(fullKey)) return;
				const cachedFull = getCachedImageDataUrl(fullKey);
				if (cachedFull !== void 0) {
					fetchedRefKeys.current.add(fullKey);
					setRefImageMap((prev) => ({
						...prev,
						[matchedRefSlide.relPath]: cachedFull
					}));
					return;
				}
				const cachedThumb = getCachedImageDataUrl(buildImageCacheKey(workspaceRoot, matchedRefSlide.relPath, matchedRefSlide.mtimeMs, "thumb"));
				if (cachedThumb !== void 0) setRefImageMap((prev) => prev[matchedRefSlide.relPath] !== void 0 ? prev : {
					...prev,
					[matchedRefSlide.relPath]: cachedThumb
				});
				let cancelled = false;
				face.getWorkspaceImageDataUrl(matchedRefSlide.relPath, workspaceRoot, { quality: 86 }).then((res) => {
					if (!cancelled && res.found && res.dataUrl !== "") {
						setCachedImageDataUrl(fullKey, res.dataUrl);
						fetchedRefKeys.current.add(fullKey);
						setRefImageMap((prev) => ({
							...prev,
							[matchedRefSlide.relPath]: res.dataUrl
						}));
					}
				}).catch(() => {});
				return () => {
					cancelled = true;
				};
			}, [
				isActive,
				compareDraft,
				matchedRefSlide,
				face,
				workspaceRoot
			]);
			(0, react.useEffect)(() => {
				if (!isActive || !compareDraft || isFullscreen) return;
				const onKey = (e) => {
					if (e.key === "Escape") {
						e.preventDefault();
						onCompareDraftChange?.(false);
					}
				};
				window.addEventListener("keydown", onKey);
				return () => window.removeEventListener("keydown", onKey);
			}, [
				compareDraft,
				isFullscreen,
				onCompareDraftChange
			]);
			const updateSplitFromClientX = (0, react.useCallback)((clientX) => {
				const rect = frameRef.current?.getBoundingClientRect();
				if (!rect || rect.width <= 0) return;
				const pct = (clientX - rect.left) / rect.width * 100;
				setSplitPct(Math.max(0, Math.min(100, Math.round(pct * 10) / 10)));
			}, []);
			(0, react.useEffect)(() => {
				let cancelled = false;
				setLoading(true);
				setIframeReady(false);
				setErrorMsg(null);
				setThumbDocs([]);
				setThumbBgs([]);
				async function loadHtml() {
					try {
						const res = await face.getDeckHtmlPreview(deck.relPath, workspaceRoot);
						if (cancelled) return;
						if (!res.found || res.html === "") {
							setErrorMsg(res.error ?? tUi(locale, "htmlMissing"));
							setHtmlDoc("");
							setSlideCount(0);
							setActiveIdx(0);
						} else {
							setHtmlDoc(res.html);
							setSlideCount(res.slideCount);
							setActiveIdx((prev) => Math.min(Math.max(prev, 0), Math.max(0, res.slideCount - 1)));
						}
					} catch (err) {
						if (!cancelled) setErrorMsg(err instanceof Error ? err.message : tUi(locale, "htmlLoadFailed"));
					} finally {
						if (!cancelled) setLoading(false);
					}
				}
				loadHtml();
				return () => {
					cancelled = true;
				};
			}, [
				face,
				deck.relPath,
				deck.htmlUpdatedAt,
				workspaceRoot,
				refreshNonce,
				locale
			]);
			const applyActiveSlideToDoc = (0, react.useCallback)((doc, targetIdx) => {
				const slides = Array.from(doc.querySelectorAll(".slide"));
				if (slides.length === 0) return;
				const safeIdx = Math.min(Math.max(targetIdx, 0), slides.length - 1);
				slides.forEach((el, i) => {
					const isCurrent = i === safeIdx;
					el.classList.toggle("is-active", isCurrent);
					el.classList.toggle("active", isCurrent);
					el.style.display = isCurrent ? "block" : "none";
				});
				const activeSlide = slides[safeIdx];
				if (activeSlide !== void 0) {
					setSlideBg(resolveSlideBg(doc, activeSlide));
					const bgMode = activeSlide.getAttribute("data-bg");
					doc.body.classList.toggle("slide-bg-gradient", bgMode === "gradient");
				}
			}, []);
			const thumbBuildTimerRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				return () => {
					if (thumbBuildTimerRef.current !== null) window.clearTimeout(thumbBuildTimerRef.current);
				};
			}, []);
			const handleIframeLoad = () => {
				const doc = iframeRef.current?.contentDocument;
				if (doc === null || doc === void 0) return;
				const dims = parseCanvasSize(doc);
				setCanvasDim(dims);
				doc.body.classList.add("capture-mode");
				if (doc.querySelector("style[data-oil-preview-override]") === null) {
					const style = doc.createElement("style");
					style.setAttribute("data-oil-preview-override", "1");
					style.textContent = buildStageOverrideCss(dims.width, dims.height);
					doc.head.appendChild(style);
				}
				const slides = Array.from(doc.querySelectorAll(".slide"));
				setSlideCount(slides.length);
				applyActiveSlideToDoc(doc, activeIdx);
				setIframeReady(true);
				if (thumbBuildTimerRef.current !== null) window.clearTimeout(thumbBuildTimerRef.current);
				const targetIframe = iframeRef.current;
				thumbBuildTimerRef.current = window.setTimeout(() => {
					thumbBuildTimerRef.current = null;
					if (iframeRef.current !== targetIframe) return;
					const liveDoc = iframeRef.current?.contentDocument;
					if (liveDoc === null || liveDoc === void 0) return;
					const snapshot = buildThumbSnapshot(liveDoc, dims.width, dims.height);
					setThumbDocs(snapshot.docs);
					setThumbBgs(snapshot.bgs);
				}, 0);
			};
			(0, react.useEffect)(() => {
				const doc = iframeRef.current?.contentDocument;
				if (doc === null || doc === void 0 || !iframeReady) return;
				applyActiveSlideToDoc(doc, activeIdx);
			}, [
				activeIdx,
				iframeReady,
				applyActiveSlideToDoc
			]);
			(0, react.useEffect)(() => {
				const btn = thumbBtnRefs.current[activeIdx];
				if (btn === null || btn === void 0) return;
				const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
				btn.scrollIntoView({
					behavior: reduced ? "auto" : "smooth",
					block: "nearest",
					inline: "center"
				});
			}, [activeIdx, slideCount]);
			const selectSlide = (0, react.useCallback)((next) => {
				if (slideCount <= 0) return;
				setActiveIdx(Math.min(Math.max(next, 0), slideCount - 1));
			}, [slideCount]);
			(0, react.useEffect)(() => {
				if (!isFullscreen) {
					if (typeof document !== "undefined" && document.fullscreenElement) document.exitFullscreen().catch(() => {});
					return;
				}
				const el = stageRef.current;
				if (el && typeof el.requestFullscreen === "function" && !document.fullscreenElement) el.requestFullscreen().catch(() => {});
				const onFsChange = () => {
					if (!document.fullscreenElement) {
						if (nativeFsEnteredRef.current) {
							nativeFsEnteredRef.current = false;
							onExitFullscreen?.();
						}
					} else if (document.fullscreenElement === el) nativeFsEnteredRef.current = true;
				};
				const onKey = (e) => {
					if (e.key === "Escape") {
						e.preventDefault();
						onExitFullscreen?.();
					} else if (e.key === "ArrowLeft" || e.key === "PageUp") {
						e.preventDefault();
						selectSlide(activeIdx - 1);
					} else if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") {
						e.preventDefault();
						selectSlide(activeIdx + 1);
					}
				};
				document.addEventListener("fullscreenchange", onFsChange);
				window.addEventListener("keydown", onKey);
				return () => {
					document.removeEventListener("fullscreenchange", onFsChange);
					window.removeEventListener("keydown", onKey);
					nativeFsEnteredRef.current = false;
				};
			}, [
				isFullscreen,
				activeIdx,
				selectSlide,
				onExitFullscreen
			]);
			const handleKeyDown = (e) => {
				if (e.key === "ArrowLeft") {
					e.preventDefault();
					selectSlide(activeIdx - 1);
				} else if (e.key === "ArrowRight") {
					e.preventDefault();
					selectSlide(activeIdx + 1);
				}
			};
			const handleStripWheel = (e) => {
				const el = stripScrollRef.current;
				if (el === null || el.scrollWidth <= el.clientWidth) return;
				if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) el.scrollLeft += e.deltaY;
			};
			const padX = isFullscreen ? 32 : 24;
			const padTop = isFullscreen ? 20 : 12;
			const padBottom = isFullscreen ? 72 : slideCount > 0 ? 104 : 24;
			const availW = Math.max(200, stageSize.width - padX * 2);
			const availH = Math.max(120, stageSize.height - padTop - padBottom);
			const scale = Math.min(availW / canvasDim.width, availH / canvasDim.height);
			const scaledW = canvasDim.width * scale;
			const scaledH = canvasDim.height * scale;
			const iframeLeft = (stageSize.width - scaledW) / 2;
			const iframeTop = padTop + (availH - scaledH) / 2;
			const isStandard16x9 = canvasDim.width === DEFAULT_CANVAS_W && canvasDim.height === DEFAULT_CANVAS_H;
			const thumbH = STUDIO_THUMB_H;
			const thumbW = isStandard16x9 ? STUDIO_THUMB_W : Math.max(40, Math.round(canvasDim.width / canvasDim.height * thumbH));
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				ref: stageRef,
				tabIndex: 0,
				onKeyDown: handleKeyDown,
				className: isFullscreen ? "os-canvas-root os-canvas-fullscreen" : "os-canvas-root",
				"data-testid": isFullscreen ? "oil-slide-fullscreen-overlay" : "oil-slide-canvas-view",
				children: [errorMsg !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "os-stage-loading",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: errorMsg })
				}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					ref: frameRef,
					"data-testid": "slide-stage-frame",
					className: "os-stage-frame",
					style: {
						left: `${iframeLeft}px`,
						top: `${iframeTop}px`,
						width: `${scaledW}px`,
						height: `${scaledH}px`,
						backgroundColor: slideBg
					},
					children: [
						(loading || !iframeReady) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "os-stage-loading",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" })
						}),
						htmlDoc !== "" && (!SUPPORTS_BLOB_URL || stageBlobUrl !== null) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("iframe", {
							ref: iframeRef,
							sandbox: "allow-same-origin",
							...SUPPORTS_BLOB_URL && stageBlobUrl !== null ? { src: stageBlobUrl } : { srcDoc: htmlDoc },
							onLoad: handleIframeLoad,
							title: tUi(locale, "canvasIframeTitle"),
							className: "os-stage-iframe",
							style: {
								width: `${canvasDim.width}px`,
								height: `${canvasDim.height}px`,
								transform: `translate(-50%, -50%) scale(${scale})`,
								opacity: iframeReady ? 1 : 0,
								pointerEvents: compareDraft ? "none" : "auto"
							}
						}, `${deck.id}-${deck.htmlUpdatedAt ?? ""}-${refreshNonce}`),
						compareDraft && (() => {
							const pageNum = activeIdx + 1;
							const draftSrc = matchedRefSlide !== null ? refImageMap[matchedRefSlide.relPath] : void 0;
							return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "os-compare-overlay",
								"data-testid": "draft-compare-overlay",
								children: [matchedRefSlide !== null ? draftSrc !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
										src: draftSrc,
										alt: tUi(locale, "slideAlt", { page: pageNum }),
										draggable: false,
										className: "os-compare-img",
										style: {
											clipPath: compareMode === "full" ? "inset(0 0 0 0)" : `inset(0 ${100 - splitPct}% 0 0)`,
											transition: isDraggingSplit ? "none" : "clip-path 140ms ease-out"
										}
									}),
									compareMode === "split" && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										"data-testid": "draft-compare-scrubber",
										className: "os-compare-scrubber",
										onPointerDown: (e) => {
											e.preventDefault();
											e.currentTarget.setPointerCapture(e.pointerId);
											setIsDraggingSplit(true);
											updateSplitFromClientX(e.clientX);
										},
										onPointerMove: (e) => {
											if (!isDraggingSplit) return;
											updateSplitFromClientX(e.clientX);
										},
										onPointerUp: (e) => {
											if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
											setIsDraggingSplit(false);
										},
										onPointerCancel: () => setIsDraggingSplit(false),
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "os-compare-divider",
											style: { left: `${splitPct}%` },
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { className: "os-compare-line" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
												className: "os-compare-handle",
												children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MoveHorizontalIcon, { size: 15 })
											})]
										})
									}),
									(compareMode === "full" || splitPct > 14) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "os-compare-badge os-compare-badge-left",
										children: tUi(locale, "draftBadge", { page: pageNum })
									}),
									compareMode === "split" && splitPct < 86 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "os-compare-badge os-compare-badge-right",
										children: tUi(locale, "htmlBadge", { page: pageNum })
									})
								] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "os-compare-empty",
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" })
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
									className: "os-compare-empty",
									children: tUi(locale, "compareEmpty")
								}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									"data-testid": "draft-compare-controls",
									className: "os-compare-controls",
									onPointerDown: (e) => e.stopPropagation(),
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-segmented os-compare-segmented",
										role: "group",
										"aria-label": tUi(locale, "compareModeAria"),
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											"data-testid": "compare-mode-split",
											"aria-pressed": compareMode === "split",
											"data-active": compareMode === "split" ? "true" : "false",
											className: "os-seg-btn",
											onClick: () => setCompareMode("split"),
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ColumnsIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "compareSplit") })]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											"data-testid": "compare-mode-full",
											"aria-pressed": compareMode === "full",
											"data-active": compareMode === "full" ? "true" : "false",
											className: "os-seg-btn",
											onClick: () => setCompareMode("full"),
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(EyeIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "compareFull") })]
										})]
									}), onCompareDraftChange !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
										type: "button",
										"data-testid": "compare-mode-close",
										className: "os-btn-surface os-compare-close",
										"aria-label": tUi(locale, "exitCompare"),
										title: `${tUi(locale, "exitCompare")} (Esc)`,
										onClick: () => onCompareDraftChange(false),
										children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CloseIcon, { size: 14 })
									})]
								})]
							});
						})()
					]
				}), isFullscreen ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
					type: "button",
					className: "os-fs-close",
					"aria-label": tUi(locale, "exitFullscreen"),
					title: `${tUi(locale, "exitFullscreen")} (Esc)`,
					onClick: () => onExitFullscreen?.(),
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CloseIcon, { size: 16 })
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "os-fs-controls",
					"data-testid": "oil-slide-fullscreen-controls",
					children: [
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "os-fs-btn",
							disabled: activeIdx <= 0,
							"aria-label": tUi(locale, "prevSlide"),
							onClick: () => selectSlide(activeIdx - 1),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronLeftIcon, { size: 15 })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "os-fs-counter",
							children: [
								String(activeIdx + 1).padStart(2, "0"),
								" /",
								" ",
								String(Math.max(1, slideCount)).padStart(2, "0")
							]
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "os-fs-btn",
							disabled: activeIdx >= slideCount - 1,
							"aria-label": tUi(locale, "nextSlide"),
							onClick: () => selectSlide(activeIdx + 1),
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronRightIcon, { size: 15 })
						}),
						deck.slides.length > 0 && onCompareDraftChange !== void 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "os-fs-divider",
							"aria-hidden": "true"
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "os-fs-exit",
							"data-active": compareDraft ? "true" : "false",
							onClick: () => onCompareDraftChange(!compareDraft),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ColumnsIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: compareDraft ? tUi(locale, "exitCompare") : tUi(locale, "compareDraft") })]
						})] }),
						/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "os-fs-divider",
							"aria-hidden": "true"
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
							type: "button",
							className: "os-fs-exit",
							"data-testid": "oil-slide-exit-fullscreen-btn",
							onClick: () => onExitFullscreen?.(),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(MinimizeIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "exitFullscreen") })]
						})
					]
				})] }) : slideCount > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "os-thumbstrip-anchor",
					"data-testid": "slide-pager-bar",
					children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "os-thumbstrip-bar",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "os-btn-ghost os-btn-sm os-strip-action",
								"data-testid": "canvas-edit-slide-btn",
								title: tUi(locale, "editSlideTooltip"),
								onClick: () => onEditSlidePrompt(activeIdx + 1),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PencilIcon, { size: 12 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "editSlide") })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "os-strip-divider",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "os-icon-btn os-btn-ghost",
								disabled: activeIdx <= 0,
								"aria-label": tUi(locale, "prevSlide"),
								onClick: () => selectSlide(activeIdx - 1),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronLeftIcon, { size: 15 })
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								ref: stripScrollRef,
								onWheel: handleStripWheel,
								className: "os-strip-scroll",
								children: Array.from({ length: slideCount }, (_, i) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ThumbTile, {
									index: i,
									locale,
									isActive: i === activeIdx,
									thumbDoc: thumbDocs[i],
									bg: thumbBgs[i] || "#F7F8FA",
									canvasW: canvasDim.width,
									canvasH: canvasDim.height,
									thumbW,
									thumbH,
									shouldEagerMount: Math.abs(i - activeIdx) <= 2,
									scrollRootRef: stripScrollRef,
									onSelect: () => selectSlide(i),
									buttonRef: (el) => {
										thumbBtnRefs.current[i] = el;
									}
								}, i))
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
								type: "button",
								className: "os-icon-btn os-btn-ghost",
								disabled: activeIdx >= slideCount - 1,
								"aria-label": tUi(locale, "nextSlide"),
								onClick: () => selectSlide(activeIdx + 1),
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronRightIcon, { size: 15 })
							})
						]
					})
				})]
			});
		}
		// src/client/EmptyEasel.tsx
		/**
		* 16:9 Modern Luminous Cobalt Silk Studio Easel — matched 1:1 with Studio WorkspaceView.
		*/
		function EmptyEasel({ brand, locale }) {
			const steps = [
				{
					num: "01",
					title: tUi(locale, "step1Title"),
					desc: tUi(locale, "step1Desc")
				},
				{
					num: "02",
					title: tUi(locale, "step2Title"),
					desc: tUi(locale, "step2Desc")
				},
				{
					num: "03",
					title: tUi(locale, "step3Title"),
					desc: tUi(locale, "step3Desc")
				}
			];
			const hasSilkBg = brand.emptyDeckCobaltDataUrl !== "";
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
				className: "os-empty-stage",
				"data-testid": "empty-canvas-stage",
				children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "os-empty-inner",
					children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "os-easel",
						children: [
							hasSilkBg ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
								src: brand.emptyDeckCobaltDataUrl,
								alt: "",
								"aria-hidden": "true",
								draggable: false,
								className: "os-easel-bg"
							}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "os-easel-fallback-bg",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "os-easel-veil",
								"aria-hidden": "true"
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "os-easel-chrome",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-easel-top",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "os-easel-brand",
											children: [brand.markDataUrl !== "" ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
												src: brand.markDataUrl,
												alt: "Oil Slide",
												draggable: false
											}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideIcon, { size: 22 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "os-easel-brand-name",
												children: "Oil Slide"
											})]
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "os-easel-ratio",
											children: "16 : 9"
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-easel-copy",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("h2", {
											className: "os-easel-heading",
											children: tUi(locale, "emptyHeading")
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
											className: "os-easel-desc",
											children: tUi(locale, "emptyDesc")
										})]
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-easel-status",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-easel-dot" }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "statusIdle") })]
									})
								]
							})
						]
					}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "os-empty-steps",
						children: steps.map((step) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-empty-step-head",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "os-empty-step-num",
								children: step.num
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "os-empty-step-title",
								children: step.title
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
							className: "os-empty-step-desc",
							children: step.desc
						})] }, step.num))
					})]
				})
			});
		}
		// src/client/rpc.ts
		function unwrap(answer, fallback) {
			if (!answer.ok || answer.value === void 0) throw new Error(answer.error?.message ?? fallback);
			return answer.value;
		}
		async function copyToClipboard(text) {
			try {
				if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
					await navigator.clipboard.writeText(text);
					return true;
				}
			} catch {}
			try {
				if (typeof document === "undefined") return false;
				const ta = document.createElement("textarea");
				ta.value = text;
				ta.setAttribute("readonly", "");
				ta.style.position = "fixed";
				ta.style.opacity = "0";
				ta.style.pointerEvents = "none";
				document.body.appendChild(ta);
				ta.select();
				const ok = document.execCommand("copy");
				ta.remove();
				return ok;
			} catch {
				return false;
			}
		}
		function buildSessionFileAddress(sessionId, relOrAbsPath) {
			const normalized = relOrAbsPath.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
			return `dsh-resource://file/session/${encodeURIComponent(sessionId).replace(/%3A/gi, ":")}/${normalized.split("/").map((seg) => encodeURIComponent(seg).replace(/%3A/gi, ":")).join("/")}`;
		}
		function readCtxService(ctx, name) {
			if (ctx === null || ctx === void 0 || typeof ctx !== "object") return void 0;
			const record = ctx;
			if (typeof record.get === "function") try {
				const val = record.get(name);
				if (val !== void 0) return val;
			} catch {}
			if (name.includes(".")) {
				let cur = record;
				for (const part of name.split(".")) {
					if (cur === null || cur === void 0 || typeof cur !== "object") return void 0;
					cur = cur[part];
				}
				return cur;
			}
			return record[name];
		}
		function createOilSlideClientFace(ctx) {
			const remoteOf = () => readCtxService(ctx, "remote.oilSlide");
			const requireRemote = () => {
				const r = remoteOf();
				if (r === void 0) throw new Error("Oil Slide 后台服务尚未就绪");
				return r;
			};
			return {
				isReady: () => remoteOf() !== void 0,
				getBrandAssets: async () => {
					const remote = remoteOf();
					if (remote === void 0) return {
						markDataUrl: "",
						emptyDeckCobaltDataUrl: ""
					};
					const answer = await remote.getBrandAssets({});
					return answer.ok && answer.value !== void 0 ? answer.value : {
						markDataUrl: "",
						emptyDeckCobaltDataUrl: ""
					};
				},
				scanDecks: async (workspaceRoot) => unwrap(await requireRemote().scanDecks(workspaceRoot !== void 0 ? { workspaceRoot } : {}), "扫描工作区画稿失败"),
				getDeckHtmlPreview: async (deckRelPath, workspaceRoot) => unwrap(await requireRemote().getDeckHtmlPreview({
					deckRelPath,
					...workspaceRoot !== void 0 ? { workspaceRoot } : {}
				}), "读取 HTML 幻灯片失败"),
				getStandaloneDeckHtml: async (deckRelPath, workspaceRoot) => unwrap(await requireRemote().getStandaloneDeckHtml({
					deckRelPath,
					...workspaceRoot !== void 0 ? { workspaceRoot } : {}
				}), "导出独立 HTML 失败"),
				getWorkspaceImageDataUrl: async (relPath, workspaceRoot, options) => {
					const remote = remoteOf();
					if (remote === void 0) return {
						found: false,
						relPath,
						mime: "",
						dataUrl: ""
					};
					const answer = await remote.getWorkspaceImageDataUrl({
						relPath,
						...workspaceRoot !== void 0 ? { workspaceRoot } : {},
						...options?.maxWidth !== void 0 ? { maxWidth: options.maxWidth } : {},
						...options?.quality !== void 0 ? { quality: options.quality } : {}
					});
					return answer.ok && answer.value !== void 0 ? answer.value : {
						found: false,
						relPath,
						mime: "",
						dataUrl: ""
					};
				},
				compileDeckPptx: async (deckRelPath, options) => unwrap(await requireRemote().compileDeckPptx({
					deckRelPath,
					...options?.workspaceRoot !== void 0 ? { workspaceRoot: options.workspaceRoot } : {},
					...options?.outRelPath !== void 0 ? { outRelPath: options.outRelPath } : {}
				}), "导出 PPTX 失败"),
				waitForPreviewSignal: async (afterSeq, options) => {
					const remote = remoteOf();
					if (remote === void 0) return {
						changed: false,
						seq: afterSeq,
						signal: null
					};
					const answer = await remote.waitForPreviewSignal({
						afterSeq,
						...options?.timeoutMs !== void 0 ? { timeoutMs: options.timeoutMs } : {}
					}, options?.signal);
					if (!answer.ok || answer.value === void 0) return {
						changed: false,
						seq: afterSeq,
						signal: null
					};
					return answer.value;
				},
				prefillComposer: async (sessionId, text) => {
					try {
						if (sessionId !== void 0) {
							const actx = readCtxService(ctx, "sessions")?.scope?.(sessionId);
							const input = readCtxService(actx, "conversation")?.input?.for?.(actx);
							if (typeof input?.setDraft === "function") {
								input.setDraft(text);
								input.focus?.();
								return "composer";
							}
						}
					} catch {}
					return await copyToClipboard(text) ? "clipboard" : "none";
				}
			};
		}
		// src/client/ReferenceGallery.tsx
		/**
		* Reference drafts, exploration pool, and Studio-matched Lightbox with clickable pager.
		*/
		const GALLERY_THUMB_MAX_W = 720;
		const GALLERY_THUMB_QUALITY = 80;
		const LIGHTBOX_FULL_QUALITY = 86;
		function ReferenceGallery({ face, locale, deck, workspaceRoot, isActive = true, fullscreenTrigger = 0, onRequestRedraw, onToast }) {
			const [imageMap, setImageMap] = (0, react.useState)({});
			const [fullImageMap, setFullImageMap] = (0, react.useState)({});
			const [lightboxIdx, setLightboxIdx] = (0, react.useState)(null);
			const [copiedIdx, setCopiedIdx] = (0, react.useState)(null);
			const fetchedRef = (0, react.useRef)(/* @__PURE__ */ new Set());
			const fetchedFullRef = (0, react.useRef)(/* @__PURE__ */ new Set());
			const slides = deck.slides;
			const exploreSlides = deck.exploreSlides ?? [];
			const overview = deck.overview;
			(0, react.useEffect)(() => {
				if (!isActive && lightboxIdx !== null) setLightboxIdx(null);
			}, [isActive, lightboxIdx]);
			(0, react.useEffect)(() => {
				if (isActive && fullscreenTrigger > 0 && (slides.length > 0 || exploreSlides.length > 0 || overview !== null)) setLightboxIdx((cur) => cur === null ? 0 : cur);
			}, [
				isActive,
				fullscreenTrigger,
				slides.length,
				exploreSlides.length,
				overview
			]);
			(0, react.useEffect)(() => {
				setLightboxIdx(null);
				setCopiedIdx(null);
				setImageMap({});
				setFullImageMap({});
				fetchedRef.current.clear();
				fetchedFullRef.current.clear();
			}, [deck.id, workspaceRoot]);
			(0, react.useEffect)(() => {
				let cancelled = false;
				const allItems = [
					...slides,
					...overview !== null ? [overview] : [],
					...exploreSlides
				];
				const cacheHits = {};
				const toFetch = [];
				for (const item of allItems) {
					const key = buildImageCacheKey(workspaceRoot, item.relPath, item.mtimeMs, "thumb");
					if (fetchedRef.current.has(key)) continue;
					const cached = getCachedImageDataUrl(key) ?? getCachedImageDataUrl(buildImageCacheKey(workspaceRoot, item.relPath, item.mtimeMs, "full"));
					if (cached !== void 0) {
						fetchedRef.current.add(key);
						cacheHits[item.relPath] = cached;
					} else toFetch.push(item);
				}
				if (Object.keys(cacheHits).length > 0) setImageMap((prev) => ({
					...prev,
					...cacheHits
				}));
				if (toFetch.length === 0) return;
				async function loadImages() {
					const CONCURRENCY = 6;
					let cursor = 0;
					const worker = async () => {
						while (!cancelled && cursor < toFetch.length) {
							const item = toFetch[cursor++];
							if (item === void 0) break;
							const key = buildImageCacheKey(workspaceRoot, item.relPath, item.mtimeMs, "thumb");
							try {
								const res = await face.getWorkspaceImageDataUrl(item.relPath, workspaceRoot, {
									maxWidth: GALLERY_THUMB_MAX_W,
									quality: GALLERY_THUMB_QUALITY
								});
								if (!cancelled && res.found && res.dataUrl !== "") {
									setCachedImageDataUrl(key, res.dataUrl);
									fetchedRef.current.add(key);
									setImageMap((prev) => ({
										...prev,
										[item.relPath]: res.dataUrl
									}));
								}
							} catch {}
						}
					};
					await Promise.all(Array.from({ length: Math.min(CONCURRENCY, toFetch.length) }, () => worker()));
				}
				loadImages();
				return () => {
					cancelled = true;
				};
			}, [
				face,
				slides,
				exploreSlides,
				overview,
				workspaceRoot
			]);
			const lightboxItems = (0, react.useMemo)(() => {
				const mainItems = slides.map((slide, idx) => ({
					relPath: slide.relPath,
					mtimeMs: slide.mtimeMs,
					label: tUi(locale, "slideLabel", { page: slide.slideNumber ?? idx + 1 })
				}));
				const expItems = exploreSlides.map((slide, idx) => ({
					relPath: slide.relPath,
					mtimeMs: slide.mtimeMs,
					label: tUi(locale, "exploreLightboxLabel", {
						idx: idx + 1,
						name: slide.name
					})
				}));
				const items = [...mainItems, ...expItems];
				if (overview !== null) items.push({
					relPath: overview.relPath,
					mtimeMs: overview.mtimeMs,
					label: tUi(locale, "overviewLabel")
				});
				return items;
			}, [
				slides,
				exploreSlides,
				overview,
				locale
			]);
			const activeLightbox = lightboxIdx !== null && lightboxIdx >= 0 && lightboxIdx < lightboxItems.length ? lightboxItems[lightboxIdx] ?? null : null;
			(0, react.useEffect)(() => {
				if (!isActive || activeLightbox === null) return;
				const key = buildImageCacheKey(workspaceRoot, activeLightbox.relPath, activeLightbox.mtimeMs, "full");
				if (fetchedFullRef.current.has(key)) return;
				const cached = getCachedImageDataUrl(key);
				if (cached !== void 0) {
					fetchedFullRef.current.add(key);
					setFullImageMap((prev) => ({
						...prev,
						[activeLightbox.relPath]: cached
					}));
					return;
				}
				let cancelled = false;
				face.getWorkspaceImageDataUrl(activeLightbox.relPath, workspaceRoot, { quality: LIGHTBOX_FULL_QUALITY }).then((res) => {
					if (!cancelled && res.found && res.dataUrl !== "") {
						setCachedImageDataUrl(key, res.dataUrl);
						fetchedFullRef.current.add(key);
						setFullImageMap((prev) => ({
							...prev,
							[activeLightbox.relPath]: res.dataUrl
						}));
					}
				}).catch(() => {});
				return () => {
					cancelled = true;
				};
			}, [
				isActive,
				activeLightbox,
				face,
				workspaceRoot
			]);
			const stepLightbox = (0, react.useCallback)((delta) => {
				setLightboxIdx((cur) => {
					if (cur === null || lightboxItems.length === 0) return cur;
					return (cur + delta + lightboxItems.length) % lightboxItems.length;
				});
			}, [lightboxItems.length]);
			(0, react.useEffect)(() => {
				if (lightboxIdx === null) return;
				const onKeyDown = (e) => {
					if (e.key === "Escape") {
						e.preventDefault();
						setLightboxIdx(null);
					} else if (e.key === "ArrowLeft") {
						e.preventDefault();
						stepLightbox(-1);
					} else if (e.key === "ArrowRight") {
						e.preventDefault();
						stepLightbox(1);
					}
				};
				window.addEventListener("keydown", onKeyDown);
				return () => window.removeEventListener("keydown", onKeyDown);
			}, [lightboxIdx, stepLightbox]);
			const handleCopySlide = async (idx, pageNum) => {
				if (await copyToClipboard(tUi(locale, "copySnippet", { page: pageNum }))) {
					setCopiedIdx(idx);
					onToast(tUi(locale, "toastCopiedRef", { page: pageNum }));
					window.setTimeout(() => {
						setCopiedIdx((cur) => cur === idx ? null : cur);
					}, 1600);
				}
			};
			if (slides.length === 0 && exploreSlides.length === 0 && overview === null) return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "os-gallery-empty",
				"data-testid": "oil-slide-gallery-view",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "os-gallery-empty-title",
					children: tUi(locale, "galleryEmptyTitle")
				}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
					className: "os-gallery-empty-desc",
					children: tUi(locale, "galleryEmptyDesc")
				})]
			});
			const overviewLightboxIdx = slides.length + exploreSlides.length;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "os-gallery-scroll",
				"data-testid": "oil-slide-gallery-view",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "os-gallery-inner",
					children: [
						(slides.length > 0 || overview !== null) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-gallery-meta",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
								className: "os-gallery-count",
								children: slides.length > 0 ? tUi(locale, "deckCount", { count: slides.length }) : ""
							}), overview !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								className: "os-btn-ghost os-btn-sm os-pill-well",
								"data-testid": "ref-overview-btn",
								onClick: () => setLightboxIdx(overviewLightboxIdx),
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(GridIcon, { size: 12 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "overviewLabel") })]
							})]
						}),
						slides.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "os-gallery-grid",
							children: slides.map((slide, idx) => {
								const pageNum = slide.slideNumber ?? idx + 1;
								const src = imageMap[slide.relPath];
								const isCopied = copiedIdx === idx;
								return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "os-ref-card",
									"data-testid": `ref-slide-card-${idx}`,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "os-ref-media",
										onClick: () => setLightboxIdx(idx),
										role: "button",
										tabIndex: 0,
										onKeyDown: (e) => {
											if (e.key === "Enter" || e.key === " ") {
												e.preventDefault();
												setLightboxIdx(idx);
											}
										},
										children: src !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
											src,
											alt: tUi(locale, "slideAlt", { page: pageNum }),
											decoding: "async",
											draggable: false
										}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" })
									}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-ref-footer",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "os-ref-label",
											children: tUi(locale, "slideLabel", { page: pageNum })
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "os-ref-actions",
											"data-pinned": isCopied ? "true" : "false",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
												type: "button",
												className: "os-ref-btn",
												"data-testid": `ref-redraw-btn-${idx}`,
												onClick: () => onRequestRedraw(slide, pageNum),
												children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(PencilIcon, { size: 12 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "editSlide") })]
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "os-ref-btn",
												"data-copied": isCopied ? "true" : "false",
												"data-testid": `ref-copy-btn-${idx}`,
												onClick: () => void handleCopySlide(idx, pageNum),
												children: isCopied ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CheckIcon, {
													size: 12,
													className: "os-icon-brand"
												}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "copied") })] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CopyIcon, { size: 12 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "copy") })] })
											})]
										})]
									})]
								}, slide.relPath);
							})
						}),
						exploreSlides.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: slides.length > 0 ? "os-explore-section os-explore-divider" : "os-explore-section",
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "os-explore-head",
								children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "os-explore-title",
									children: tUi(locale, "explorePoolTitle", { count: exploreSlides.length })
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "os-explore-grid",
								children: exploreSlides.map((item, eIdx) => {
									const lbIdx = slides.length + eIdx;
									const src = imageMap[item.relPath];
									return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-ref-card",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
											type: "button",
											className: "os-ref-media os-ref-media-btn",
											onClick: () => setLightboxIdx(lbIdx),
											children: src !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
												src,
												alt: item.name,
												decoding: "async",
												draggable: false
											}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" })
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
											className: "os-ref-footer",
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "os-explore-name",
												children: item.name
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "os-explore-opt",
												children: tUi(locale, "exploreOption", { idx: eIdx + 1 })
											})]
										})]
									}, item.relPath);
								})
							})]
						})
					]
				}), activeLightbox !== null && lightboxIdx !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
					className: "os-lightbox-backdrop",
					"data-testid": "ref-lightbox",
					onClick: () => setLightboxIdx(null),
					children: [
						lightboxItems.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "os-lightbox-nav",
							"data-dir": "prev",
							"aria-label": tUi(locale, "prevImage"),
							onClick: (e) => {
								e.stopPropagation();
								stepLightbox(-1);
							},
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronLeftIcon, { size: 18 })
						}),
						/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-lightbox-stage",
							onClick: (e) => e.stopPropagation(),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
								className: "os-lightbox-frame",
								children: (fullImageMap[activeLightbox.relPath] ?? imageMap[activeLightbox.relPath]) !== void 0 ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("img", {
									src: fullImageMap[activeLightbox.relPath] ?? imageMap[activeLightbox.relPath],
									alt: activeLightbox.label,
									className: "os-lightbox-img"
								}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "os-spinner",
									style: { color: "#ffffff" }
								})
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "os-lightbox-bar",
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
										className: "os-lightbox-info",
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "os-lightbox-label",
											children: activeLightbox.label
										}), lightboxItems.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
											className: "os-lightbox-counter",
											children: [
												lightboxIdx + 1,
												" / ",
												lightboxItems.length
											]
										})]
									}),
									lightboxItems.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "os-lightbox-pager",
										children: lightboxItems.map((item, idx) => {
											return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
												type: "button",
												className: "os-lightbox-page-btn",
												"data-active": idx === lightboxIdx ? "true" : "false",
												onClick: () => setLightboxIdx(idx),
												children: String(idx + 1).padStart(2, "0")
											}, item.relPath);
										})
									}),
									/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: "os-lightbox-close-pill",
										"aria-label": tUi(locale, "closeLightbox"),
										onClick: () => setLightboxIdx(null),
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CloseIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "close") })]
									})
								]
							})]
						}),
						lightboxItems.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
							type: "button",
							className: "os-lightbox-nav",
							"data-dir": "next",
							"aria-label": tUi(locale, "nextImage"),
							onClick: (e) => {
								e.stopPropagation();
								stepLightbox(1);
							},
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronRightIcon, { size: 18 })
						})
					]
				})]
			});
		}
		// src/client/OilSlideTab.tsx
		function sanitizeFilenameBase(raw) {
			const cleaned = raw.trim().replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, "-").replace(/^-+|-+$/g, "");
			return cleaned !== "" ? cleaned : "oil-slide-deck";
		}
		function triggerHtmlDownload(filename, html) {
			const blob = new Blob([html], { type: "text/html;charset=utf-8" });
			const url = URL.createObjectURL(blob);
			const a = document.createElement("a");
			a.href = url;
			a.download = filename;
			a.style.display = "none";
			document.body.appendChild(a);
			a.click();
			a.remove();
			window.setTimeout(() => URL.revokeObjectURL(url), 1e3);
		}
		/**
		* Oil Slide workspace in the Harness sidebar — aligned with Studio WorkspaceView.
		*/
		function OilSlideTab({ face, locale, remoteReadyTick, previewSignal, sessionId, workspaceRoot, onBindRefresh, onOpenResource }) {
			const [resolvedWorkspace, setResolvedWorkspace] = (0, react.useState)(null);
			const [brand, setBrand] = (0, react.useState)({
				markDataUrl: "",
				emptyDeckCobaltDataUrl: ""
			});
			const [decks, setDecks] = (0, react.useState)([]);
			const [selectedDeckId, setSelectedDeckId] = (0, react.useState)("");
			const [activeTab, setActiveTab] = (0, react.useState)("canvas");
			const [mountedTabs, setMountedTabs] = (0, react.useState)({
				canvas: false,
				reference: false
			});
			const [canvasSlideCount, setCanvasSlideCount] = (0, react.useState)(0);
			const [deckMenuOpen, setDeckMenuOpen] = (0, react.useState)(false);
			const [loading, setLoading] = (0, react.useState)(false);
			const [exportingHtml, setExportingHtml] = (0, react.useState)(false);
			const [compiling, setCompiling] = (0, react.useState)(false);
			const [compareDraft, setCompareDraft] = (0, react.useState)(false);
			const [isFullscreen, setIsFullscreen] = (0, react.useState)(false);
			const [refFullscreenTrigger, setRefFullscreenTrigger] = (0, react.useState)(0);
			const [refreshNonce, setRefreshNonce] = (0, react.useState)(0);
			const [toast, setToast] = (0, react.useState)(null);
			const toastTimerRef = (0, react.useRef)(null);
			const pickerRef = (0, react.useRef)(null);
			const showToast = (0, react.useCallback)((message) => {
				setToast(message);
				if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
				toastTimerRef.current = window.setTimeout(() => {
					setToast(null);
					toastTimerRef.current = null;
				}, 3e3);
			}, []);
			(0, react.useEffect)(() => {
				return () => {
					if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
				};
			}, []);
			(0, react.useEffect)(() => {
				if (!deckMenuOpen) return;
				const onPointerDown = (e) => {
					if (pickerRef.current && !pickerRef.current.contains(e.target)) setDeckMenuOpen(false);
				};
				const onKeyDown = (e) => {
					if (e.key === "Escape") setDeckMenuOpen(false);
				};
				window.addEventListener("mousedown", onPointerDown);
				window.addEventListener("keydown", onKeyDown);
				return () => {
					window.removeEventListener("mousedown", onPointerDown);
					window.removeEventListener("keydown", onKeyDown);
				};
			}, [deckMenuOpen]);
			const brandLoadedRef = (0, react.useRef)(false);
			(0, react.useEffect)(() => {
				if (!face.isReady() || brandLoadedRef.current) return;
				let cancelled = false;
				face.getBrandAssets().then((res) => {
					if (!cancelled && (res.markDataUrl !== "" || res.emptyDeckCobaltDataUrl !== "")) {
						brandLoadedRef.current = true;
						setBrand(res);
					}
				}).catch(() => {});
				return () => {
					cancelled = true;
				};
			}, [face, remoteReadyTick]);
			const scanReqIdRef = (0, react.useRef)(0);
			const refreshDecks = (0, react.useCallback)(async (bumpCanvas = false) => {
				if (!face.isReady()) return null;
				const reqId = ++scanReqIdRef.current;
				setLoading(true);
				try {
					const scanned = await face.scanDecks(workspaceRoot);
					if (reqId !== scanReqIdRef.current) return null;
					setResolvedWorkspace(scanned.workspaceRoot);
					setDecks(scanned.decks);
					if (bumpCanvas) setRefreshNonce((n) => n + 1);
					return scanned.decks;
				} catch (error) {
					if (reqId !== scanReqIdRef.current) return null;
					showToast(error instanceof Error ? error.message : tUi(locale, "toastRefreshFail"));
					return null;
				} finally {
					if (reqId === scanReqIdRef.current) setLoading(false);
				}
			}, [
				face,
				workspaceRoot,
				showToast,
				locale
			]);
			(0, react.useEffect)(() => {
				refreshDecks(false);
			}, [refreshDecks, remoteReadyTick]);
			const lastHandledSignalSeqRef = (0, react.useRef)(0);
			(0, react.useEffect)(() => {
				if (!previewSignal || previewSignal.seq <= lastHandledSignalSeqRef.current) return;
				const normalizeWs = (p) => p ? p.replace(/\\/g, "/").replace(/\/+$/, "") : null;
				const signalWs = normalizeWs(previewSignal.workspaceRoot);
				const localWs = normalizeWs(workspaceRoot ?? resolvedWorkspace);
				if (signalWs !== null && localWs !== null && signalWs !== localWs) return;
				lastHandledSignalSeqRef.current = previewSignal.seq;
				(async () => {
					const freshDecks = await refreshDecks(true);
					if (previewSignal.tab === "canvas" || previewSignal.tab === "reference") setActiveTab(previewSignal.tab);
					if (previewSignal.deckRelPath && freshDecks !== null) {
						const targetRel = previewSignal.deckRelPath.replace(/\\/g, "/").replace(/^\.\/+/, "");
						const matched = freshDecks.find((d) => d.relPath === targetRel || d.relPath.endsWith(`/${targetRel}`) || d.name === targetRel);
						if (matched) setSelectedDeckId(matched.id);
					}
				})();
			}, [
				previewSignal,
				refreshDecks,
				workspaceRoot,
				resolvedWorkspace
			]);
			(0, react.useEffect)(() => {
				if (onBindRefresh === void 0) return;
				const dispose = onBindRefresh(() => {
					refreshDecks(true);
				});
				return typeof dispose === "function" ? dispose : void 0;
			}, [onBindRefresh, refreshDecks]);
			const activeDeck = (0, react.useMemo)(() => {
				if (decks.length === 0) return null;
				return decks.find((d) => d.id === selectedDeckId) ?? decks[0] ?? null;
			}, [decks, selectedDeckId]);
			(0, react.useEffect)(() => {
				setCanvasSlideCount(0);
			}, [activeDeck?.id]);
			(0, react.useEffect)(() => {
				if (activeDeck === null) return;
				if (activeDeck.id !== selectedDeckId) setSelectedDeckId(activeDeck.id);
				const slides = activeDeck.slides ?? [];
				const exploreSlides = activeDeck.exploreSlides ?? [];
				const hasHtml = activeDeck.htmlRelPath !== null;
				const hasRef = slides.length > 0 || exploreSlides.length > 0 || activeDeck.overview !== null;
				if (activeTab === "canvas" && !hasHtml && hasRef) setActiveTab("reference");
				else if (activeTab === "reference" && !hasRef && hasHtml) setActiveTab("canvas");
			}, [
				activeDeck,
				selectedDeckId,
				activeTab
			]);
			const activeSlides = activeDeck?.slides ?? [];
			const activeExploreSlides = activeDeck?.exploreSlides ?? [];
			const hasHtml = activeDeck?.htmlRelPath !== null && activeDeck?.htmlRelPath !== void 0;
			const hasRef = activeDeck !== null && (activeSlides.length > 0 || activeExploreSlides.length > 0 || activeDeck.overview !== null);
			const hasAnyVisual = activeDeck !== null && (hasHtml || hasRef || activeDeck.pptxRelPath !== null);
			(0, react.useEffect)(() => {
				if (!hasAnyVisual || activeDeck === null) {
					setMountedTabs({
						canvas: false,
						reference: false
					});
					return;
				}
				const wantCanvas = activeTab === "canvas" && hasHtml;
				const wantRef = !wantCanvas;
				setMountedTabs((prev) => {
					const nextCanvas = prev.canvas && hasHtml || wantCanvas;
					const nextRef = prev.reference || wantRef;
					if (prev.canvas === nextCanvas && prev.reference === nextRef) return prev;
					return {
						canvas: nextCanvas,
						reference: nextRef
					};
				});
			}, [
				hasAnyVisual,
				activeDeck,
				activeTab,
				hasHtml
			]);
			const openResourceFile = (0, react.useCallback)((relPath) => {
				if (onOpenResource === void 0 || sessionId === void 0) return false;
				try {
					onOpenResource(buildSessionFileAddress(sessionId, relPath));
					return true;
				} catch {
					return false;
				}
			}, [onOpenResource, sessionId]);
			const handleExportHtml = async () => {
				if (activeDeck === null || !hasHtml || exportingHtml) return;
				setExportingHtml(true);
				try {
					const res = await face.getStandaloneDeckHtml(activeDeck.relPath, workspaceRoot);
					if (!res.found || res.html === "") {
						showToast(res.error ?? tUi(locale, "toastExportHtmlFail"));
						return;
					}
					triggerHtmlDownload(`${sanitizeFilenameBase(activeDeck.name)}.html`, res.html);
					showToast(tUi(locale, "toastExportHtmlDone"));
				} catch (error) {
					showToast(error instanceof Error ? error.message : tUi(locale, "toastExportHtmlFail"));
				} finally {
					setExportingHtml(false);
				}
			};
			const handleExportPptx = async () => {
				if (activeDeck === null || compiling) return;
				if (activeDeck.pptxRelPath !== null && (!activeDeck.pptxStale || !hasHtml)) {
					const opened = openResourceFile(activeDeck.pptxRelPath);
					showToast(opened ? tUi(locale, "toastOpenedPptx", { path: activeDeck.pptxRelPath }) : tUi(locale, "toastReadyPptx", { path: activeDeck.pptxRelPath }));
					return;
				}
				if (!hasHtml) return;
				setCompiling(true);
				try {
					const res = await face.compileDeckPptx(activeDeck.relPath, { workspaceRoot });
					if (res.ok) {
						showToast(tUi(locale, "toastExportedPptx", { path: res.pptxRelPath }));
						await refreshDecks(false);
						openResourceFile(res.pptxRelPath);
					} else showToast(res.error ?? tUi(locale, "toastExportPptxFail"));
				} catch (error) {
					showToast(error instanceof Error ? error.message : tUi(locale, "toastExportPptxFail"));
				} finally {
					setCompiling(false);
				}
			};
			const handleEditSlidePrompt = async (pageNum, slide) => {
				const prompt = slide !== void 0 ? tUi(locale, "editPromptWithPath", {
					page: pageNum,
					path: slide.relPath
				}) : tUi(locale, "editPromptPlain", { page: pageNum });
				const mode = await face.prefillComposer(sessionId, prompt);
				if (mode === "composer") showToast(tUi(locale, "toastEditPrefilled", { page: pageNum }));
				else if (mode === "clipboard") showToast(tUi(locale, "toastEditCopied", { page: pageNum }));
			};
			const exportPptxLabel = compiling ? tUi(locale, "exportingPptx") : activeDeck?.pptxRelPath !== null && !activeDeck?.pptxStale ? tUi(locale, "openPptx") : tUi(locale, "exportPptx");
			const compareLabel = compareDraft ? tUi(locale, "exitCompare") : tUi(locale, "compareDraft");
			const draftCountBadge = activeDeck !== null ? activeSlides.length > 0 ? activeSlides.length : activeExploreSlides.length > 0 ? activeExploreSlides.length : null : null;
			const slideCountBadge = hasHtml && canvasSlideCount > 0 ? canvasSlideCount : null;
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				className: "os-workspace",
				"data-testid": "oil-slide-root",
				"data-workspace-root": resolvedWorkspace ?? "",
				children: [
					hasAnyVisual && activeDeck !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "os-toolbar",
						"data-testid": "oil-slide-toolbar",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-segmented",
							role: "tablist",
							"aria-label": tUi(locale, "viewSwitchAria"),
							children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "tab",
								"aria-selected": activeTab === "reference",
								disabled: !hasRef,
								className: "os-seg-btn",
								"data-testid": "oil-slide-tab-reference",
								"data-active": activeTab === "reference" ? "true" : "false",
								onClick: () => {
									setCompareDraft(false);
									setIsFullscreen(false);
									setActiveTab("reference");
								},
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(ImageIcon, { size: 14 }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "tabDrafts") }),
									draftCountBadge !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "os-seg-badge",
										children: draftCountBadge
									})
								]
							}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
								type: "button",
								role: "tab",
								"aria-selected": activeTab === "canvas",
								disabled: !hasHtml,
								className: "os-seg-btn",
								"data-testid": "oil-slide-tab-canvas",
								"data-active": activeTab === "canvas" ? "true" : "false",
								onClick: () => setActiveTab("canvas"),
								children: [
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)(CodeIcon, { size: 14 }),
									/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: tUi(locale, "tabSlides") }),
									slideCountBadge !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "os-seg-badge",
										children: slideCountBadge
									})
								]
							})]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-toolbar-right",
							children: [
								decks.length > 1 && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
									className: "os-deck-picker",
									ref: pickerRef,
									children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
										type: "button",
										className: "os-btn-surface os-btn-sm os-tool-btn-max",
										"data-testid": "oil-slide-deck-picker",
										"aria-expanded": deckMenuOpen,
										onClick: () => setDeckMenuOpen((open) => !open),
										children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
											className: "os-tool-btn-label",
											children: activeDeck.name
										}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ChevronDownIcon, { size: 12 })]
									}), deckMenuOpen && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
										className: "os-deck-menu",
										role: "menu",
										children: decks.map((d) => /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
											type: "button",
											role: "menuitem",
											className: "os-deck-menu-item",
											"data-selected": d.id === activeDeck.id ? "true" : "false",
											onClick: () => {
												setSelectedDeckId(d.id);
												setCompareDraft(false);
												setDeckMenuOpen(false);
												if (d.htmlRelPath !== null) setActiveTab("canvas");
												else setActiveTab("reference");
											},
											children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "os-deck-menu-name",
												children: d.name
											}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
												className: "os-deck-menu-meta",
												children: d.slides.length > 0 ? `${d.slides.length}p` : "HTML"
											})]
										}, d.id))
									})]
								}),
								activeTab === "canvas" && hasHtml && activeDeck.slides.length > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: compareDraft ? "os-icon-btn os-btn-active" : "os-icon-btn os-btn-ghost",
									"data-testid": "oil-slide-compare-draft-btn",
									"data-active": compareDraft ? "true" : "false",
									"aria-label": compareLabel,
									title: compareLabel,
									onClick: () => setCompareDraft((prev) => !prev),
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ColumnsIcon, { size: 14 })
								}),
								hasHtml && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "os-btn-surface os-btn-sm os-export-html-btn",
									"data-testid": "oil-slide-export-html-btn",
									disabled: exportingHtml,
									"aria-label": tUi(locale, "exportHtml"),
									title: tUi(locale, "exportHtml"),
									onClick: () => void handleExportHtml(),
									children: [exportingHtml ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(DownloadIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
										className: "os-export-html-label",
										children: exportingHtml ? tUi(locale, "exportingHtml") : tUi(locale, "exportHtml")
									})]
								}),
								(hasHtml || activeDeck.pptxRelPath !== null) && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("button", {
									type: "button",
									className: "os-btn-primary os-btn-sm",
									"data-testid": "oil-slide-export-pptx-btn",
									disabled: compiling,
									onClick: () => void handleExportPptx(),
									children: [compiling ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { className: "os-spinner" }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)(FileOutputIcon, { size: 13 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: exportPptxLabel })]
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "os-icon-btn os-btn-ghost",
									"data-testid": "oil-slide-fullscreen-btn",
									"aria-label": tUi(locale, "fullscreen"),
									title: tUi(locale, "fullscreen"),
									onClick: () => {
										if (activeTab === "canvas" && hasHtml) setIsFullscreen(true);
										else if (hasRef) setRefFullscreenTrigger((n) => n + 1);
									},
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(MaximizeIcon, { size: 14 })
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "os-icon-btn os-btn-ghost",
									"aria-label": tUi(locale, "refresh"),
									title: tUi(locale, "refresh"),
									disabled: loading,
									onClick: () => void refreshDecks(true),
									children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(RefreshIcon, { size: 14 })
								})
							]
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "os-content",
						children: !hasAnyVisual || activeDeck === null ? /* @__PURE__ */ (0, react_jsx_runtime.jsx)(EmptyEasel, {
							brand,
							locale
						}) : /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [(mountedTabs.canvas || activeTab === "canvas" && hasHtml) && hasHtml && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "os-tab-pane",
							style: { display: activeTab === "canvas" ? "block" : "none" },
							"aria-hidden": activeTab !== "canvas",
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(CanvasPreview, {
								face,
								locale,
								deck: activeDeck,
								workspaceRoot,
								refreshNonce,
								isActive: activeTab === "canvas",
								compareDraft,
								onCompareDraftChange: setCompareDraft,
								isFullscreen,
								onExitFullscreen: () => setIsFullscreen(false),
								onSlideCountChange: setCanvasSlideCount,
								onEditSlidePrompt: (pageNum) => void handleEditSlidePrompt(pageNum)
							})
						}), (mountedTabs.reference || activeTab === "reference" || !hasHtml) && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "os-tab-pane",
							style: { display: activeTab === "reference" || !hasHtml ? "block" : "none" },
							"aria-hidden": activeTab === "canvas" && hasHtml,
							children: /* @__PURE__ */ (0, react_jsx_runtime.jsx)(ReferenceGallery, {
								face,
								locale,
								deck: activeDeck,
								workspaceRoot,
								isActive: activeTab === "reference" || !hasHtml,
								fullscreenTrigger: refFullscreenTrigger,
								onRequestRedraw: (slide, pageNum) => void handleEditSlidePrompt(pageNum, slide),
								onToast: showToast
							})
						})] })
					}),
					toast !== null && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "os-toast",
						role: "status",
						"data-testid": "oil-slide-toast",
						children: toast
					})
				]
			});
		}
		// src/client/pluginCss.ts
		const STORE_KEY = "__dshOilSlideCss";
		const PLUGIN_ATTR = "dsh-oil-slide";
		function getCssStore() {
			const g = globalThis;
			g[STORE_KEY] ??= { sheets: /* @__PURE__ */ new Map() };
			return g[STORE_KEY];
		}
		function mountSheet(tagId, css) {
			if (typeof document === "undefined") return;
			const existing = document.querySelector(`style[data-plugin-css=${JSON.stringify(tagId)}]`);
			const tag = existing !== null && existing.tagName.toLowerCase() === "style" ? existing : document.createElement("style");
			tag.dataset.plugin = PLUGIN_ATTR;
			tag.dataset.pluginCss = tagId;
			tag.textContent = css;
			if (existing === null) document.head.appendChild(tag);
		}
		function registerPluginCss(tagId, css) {
			getCssStore().sheets.set(tagId, css);
			mountSheet(tagId, css);
		}
		function remountPluginCss() {
			for (const [tagId, css] of getCssStore().sheets) mountSheet(tagId, css);
		}
		function releasePluginCss() {
			if (typeof document === "undefined") return;
			for (const tag of document.querySelectorAll(`style[data-plugin="${PLUGIN_ATTR}"]`)) tag.remove();
		}
		// \0dsh-oil-slide-css:src/client/styles.css.mjs
		registerPluginCss("dsh-oil-slide/styles.css", "/* Oil Slide sidebar — strictly aligned with DESIGN.md (4 surfaces / 2 hairlines / 3 inks / 1 cobalt) */\n.os-workspace {\n  /* 4 neutral surfaces */\n  --os-paper: #f7f8fa;\n  --os-surface: #ffffff;\n  --os-well: #eef1f5;\n  --os-hover: #e5e9f0;\n\n  /* 2 hairlines */\n  --os-line: #e5e8ee;\n  --os-line-strong: #d1d6df;\n\n  /* 3 inks */\n  --os-ink: #14171f;\n  --os-ink-2: #545b69;\n  --os-ink-3: #858d9d;\n\n  /* 1 exclusive brand cobalt */\n  --os-brand: #3a83ef;\n  --os-brand-hover: #2f76e2;\n  --os-brand-active: #2668cf;\n  --os-brand-soft: #edf4ff;\n  --os-brand-tag-ink: #1f5fbf;\n\n  /* Shadows matching Studio globals.css */\n  --os-shadow-btn: 0 1px 1.5px rgba(20, 23, 31, 0.04);\n  --os-shadow-card:\n    0 0 0 1px rgba(20, 23, 31, 0.06),\n    0 1px 2px rgba(20, 23, 31, 0.03),\n    0 6px 20px rgba(20, 23, 31, 0.04);\n  --os-shadow-raised:\n    0 0 0 1px rgba(20, 23, 31, 0.07),\n    0 4px 16px rgba(20, 23, 31, 0.06);\n  --os-shadow-overlay:\n    0 0 0 1px rgba(20, 23, 31, 0.08),\n    0 18px 48px rgba(15, 23, 42, 0.14);\n\n  --os-ease: cubic-bezier(0.22, 1, 0.36, 1);\n  --os-serif: \"Instrument Serif\", \"Songti SC\", \"STSong\", \"Noto Serif SC\", Georgia, serif;\n  --os-sans: \"Inter\", -apple-system, BlinkMacSystemFont, \"PingFang SC\", \"Hiragino Sans GB\", \"Microsoft YaHei\", sans-serif;\n  --os-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;\n\n  box-sizing: border-box;\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  flex: 1 1 auto;\n  height: 100%;\n  width: 100%;\n  min-height: 0;\n  min-width: 0;\n  background: var(--os-paper);\n  color: var(--os-ink);\n  font-family: var(--os-sans);\n  font-size: 13px;\n  line-height: 1.5;\n  overflow: hidden;\n  -webkit-font-smoothing: antialiased;\n  container-type: inline-size;\n}\n\n.os-error-stage {\n  align-items: center;\n  justify-content: center;\n  padding: 24px;\n}\n\n.os-error-card {\n  max-width: 360px;\n  width: 100%;\n  padding: 20px;\n  border-radius: 16px;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  box-shadow: var(--os-shadow-card);\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 10px;\n}\n\n.os-error-title {\n  margin: 0;\n  font-size: 14px;\n  font-weight: 600;\n  color: var(--os-ink);\n}\n\n.os-error-detail {\n  margin: 0;\n  font-family: var(--os-mono);\n  font-size: 11.5px;\n  line-height: 1.5;\n  color: var(--os-ink-2);\n  word-break: break-word;\n}\n\n.os-workspace *,\n.os-workspace *::before,\n.os-workspace *::after {\n  box-sizing: border-box;\n}\n\n.os-workspace button:focus-visible,\n.os-workspace [role=\"button\"]:focus-visible {\n  outline: 2px solid var(--os-brand);\n  outline-offset: 2px;\n}\n\n.os-icon-brand {\n  color: var(--os-brand);\n}\n\n/* ── Unified Studio Button Primitives (matches globals.css) ── */\n.os-btn-sm {\n  height: 28px;\n  padding: 0 10px;\n  border-radius: 8px;\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 1;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  white-space: nowrap;\n  cursor: pointer;\n}\n\n.os-icon-btn {\n  appearance: none;\n  width: 28px;\n  height: 28px;\n  padding: 0;\n  border-radius: 8px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  flex: none;\n}\n\n/* Primary CTA (#3A83EF solid cobalt — sole primary button per viewport) */\n.os-btn-primary {\n  appearance: none;\n  border: 0;\n  background: var(--os-brand);\n  color: var(--os-surface);\n  padding: 0 12px;\n  box-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, 0.16),\n    0 1px 2px rgba(20, 56, 128, 0.16);\n  transition:\n    background-color 150ms var(--os-ease),\n    box-shadow 150ms var(--os-ease),\n    transform 120ms var(--os-ease);\n}\n\n.os-btn-primary:hover:not(:disabled) {\n  background: var(--os-brand-hover);\n}\n\n.os-btn-primary:active:not(:disabled) {\n  background: var(--os-brand-active);\n  transform: scale(0.985);\n}\n\n.os-btn-primary:disabled {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n/* Secondary flat white surface button */\n.os-btn-surface {\n  appearance: none;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  color: var(--os-ink);\n  box-shadow: var(--os-shadow-btn);\n  transition:\n    background-color 150ms var(--os-ease),\n    border-color 150ms var(--os-ease),\n    color 140ms var(--os-ease),\n    transform 120ms var(--os-ease);\n}\n\n.os-btn-surface:hover:not(:disabled) {\n  background: var(--os-paper);\n  border-color: var(--os-line-strong);\n}\n\n.os-btn-surface:active:not(:disabled) {\n  background: var(--os-well);\n  transform: scale(0.985);\n}\n\n.os-btn-surface:disabled {\n  opacity: 0.4;\n  cursor: not-allowed;\n}\n\n/* Tertiary / ghost button */\n.os-btn-ghost {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  color: var(--os-ink-2);\n  transition:\n    background-color 150ms var(--os-ease),\n    color 150ms var(--os-ease),\n    transform 120ms var(--os-ease);\n}\n\n.os-btn-ghost:hover:not(:disabled) {\n  background: var(--os-well);\n  color: var(--os-ink);\n}\n\n.os-btn-ghost:active:not(:disabled) {\n  transform: scale(0.985);\n}\n\n.os-btn-ghost:disabled {\n  opacity: 0.25;\n  cursor: default;\n}\n\n/* Borderless soft cobalt toggle active button (matches Studio .oil-btn-active) */\n.os-btn-active {\n  appearance: none;\n  border: 1px solid transparent;\n  background: var(--os-brand-soft);\n  color: #1f5fbf;\n  transition:\n    background-color 140ms var(--os-ease),\n    color 140ms var(--os-ease),\n    transform 120ms var(--os-ease);\n}\n\n.os-btn-active:hover:not(:disabled) {\n  background: #dfecff;\n  color: #1851a8;\n}\n\n.os-btn-active:active:not(:disabled) {\n  background: #d3e4ff;\n  transform: scale(0.985);\n}\n\n.os-pill-well {\n  border-radius: 999px;\n  background: var(--os-well);\n  color: var(--os-ink);\n}\n\n.os-pill-well:hover:not(:disabled) {\n  background: var(--os-hover);\n  color: var(--os-ink);\n}\n\n/* ── Single Internal Toolbar (48px, transparent over --os-paper) ── */\n.os-toolbar {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  height: 48px;\n  padding: 4px 14px 0;\n  background: transparent;\n  flex: none;\n  z-index: 20;\n  min-width: 0;\n}\n\n.os-toolbar-right {\n  display: flex;\n  align-items: center;\n  gap: 5px;\n  min-width: 0;\n  flex-shrink: 1;\n}\n\n/* SegmentedControl (matches Studio SegmentedControl.tsx: borderless bg-well + 2px pad + 6px inner radius) */\n.os-segmented {\n  display: inline-grid;\n  grid-auto-flow: column;\n  grid-auto-columns: minmax(0, 1fr);\n  min-height: 32px;\n  padding: 2px;\n  border-radius: 8px;\n  background: var(--os-well);\n  user-select: none;\n  flex: none;\n}\n\n.os-seg-btn {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  color: var(--os-ink-2);\n  font: inherit;\n  font-size: 12.5px;\n  font-weight: 500;\n  line-height: 1;\n  min-height: 28px;\n  padding: 0 12px;\n  border-radius: 6px;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  gap: 6px;\n  white-space: nowrap;\n  cursor: pointer;\n  transition: color 150ms ease, background-color 150ms ease, box-shadow 150ms ease;\n}\n\n.os-seg-btn:hover:not(:disabled) {\n  color: var(--os-ink);\n}\n\n.os-seg-btn:disabled {\n  opacity: 0.4;\n  cursor: default;\n}\n\n.os-seg-btn[data-active=\"true\"] {\n  background: var(--os-surface);\n  color: var(--os-ink);\n  box-shadow: var(--os-shadow-btn);\n}\n\n.os-seg-badge {\n  font-family: var(--os-mono);\n  font-size: 10.5px;\n  font-variant-numeric: tabular-nums;\n  color: var(--os-ink-3);\n}\n\n.os-tool-btn-max {\n  max-width: 148px;\n}\n\n.os-tool-btn-label {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n}\n\n/* Custom sleek deck menu popover */\n.os-deck-picker {\n  position: relative;\n  display: inline-flex;\n}\n\n.os-deck-menu {\n  position: absolute;\n  top: calc(100% + 6px);\n  right: 0;\n  min-width: 204px;\n  max-width: 280px;\n  padding: 6px;\n  border-radius: 12px;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  box-shadow: var(--os-shadow-overlay);\n  z-index: 60;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.os-deck-menu-item {\n  appearance: none;\n  border: 0;\n  width: 100%;\n  background: transparent;\n  border-radius: 8px;\n  padding: 7px 10px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font: inherit;\n  font-size: 12px;\n  color: var(--os-ink-2);\n  text-align: left;\n  cursor: pointer;\n  transition: background-color 120ms ease, color 120ms ease;\n}\n\n.os-deck-menu-item:hover {\n  background: var(--os-well);\n  color: var(--os-ink);\n}\n\n.os-deck-menu-item[data-selected=\"true\"] {\n  background: var(--os-brand-soft);\n  color: var(--os-brand-tag-ink);\n  font-weight: 500;\n}\n\n.os-deck-menu-name {\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  min-width: 0;\n}\n\n.os-deck-menu-meta {\n  font-family: var(--os-mono);\n  font-size: 10.5px;\n  font-variant-numeric: tabular-nums;\n  color: var(--os-ink-3);\n  flex: none;\n}\n\n.os-deck-menu-item[data-selected=\"true\"] .os-deck-menu-meta {\n  color: var(--os-brand-tag-ink);\n  opacity: 0.78;\n}\n\n@container (max-width: 720px) {\n  .os-toolbar {\n    padding: 4px 12px 0;\n  }\n  .os-seg-btn {\n    padding: 0 9px;\n    gap: 5px;\n  }\n  .os-tool-btn-max {\n    max-width: 112px;\n  }\n  .os-export-html-label {\n    display: none;\n  }\n  .os-export-html-btn {\n    width: 28px;\n    padding: 0;\n  }\n}\n\n@container (max-width: 560px) {\n  .os-seg-btn svg {\n    display: none;\n  }\n  .os-seg-btn {\n    padding: 0 8px;\n    font-size: 12px;\n  }\n  .os-tool-btn-max {\n    max-width: 92px;\n  }\n}\n\n@container (max-width: 440px) {\n  .os-toolbar {\n    padding: 4px 8px 0;\n    gap: 4px;\n  }\n  .os-toolbar-right {\n    gap: 4px;\n  }\n  .os-btn-primary.os-btn-sm {\n    padding: 0 8px;\n  }\n  .os-tool-btn-max {\n    max-width: 72px;\n  }\n}\n\n/* ── Main Content Container ───────────────────────────── */\n.os-content {\n  position: relative;\n  flex: 1 1 auto;\n  min-height: 0;\n  width: 100%;\n  overflow: hidden;\n  background: transparent;\n}\n\n.os-tab-pane {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  overflow: hidden;\n}\n\n/* ── Empty State: 16:9 Modern Luminous Cobalt Silk Studio Easel ── */\n.os-empty-stage {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  height: 100%;\n  width: 100%;\n  padding: 28px 24px;\n  overflow-y: auto;\n}\n\n.os-empty-inner {\n  width: 100%;\n  max-width: 660px;\n}\n\n.os-easel {\n  position: relative;\n  width: 100%;\n  aspect-ratio: 16 / 9;\n  overflow: hidden;\n  border-radius: 16px;\n  border: 1px solid var(--os-line);\n  background: var(--os-paper);\n  box-shadow: 0 14px 40px rgba(15, 23, 42, 0.06);\n}\n\n.os-easel-bg {\n  pointer-events: none;\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  object-position: right center;\n  opacity: 0.95;\n  user-select: none;\n  display: block;\n}\n\n.os-easel-fallback-bg {\n  pointer-events: none;\n  position: absolute;\n  inset: 0;\n  background:\n    radial-gradient(70% 90% at 92% 20%, rgba(58, 131, 239, 0.14) 0%, rgba(58, 131, 239, 0) 72%),\n    radial-gradient(58% 72% at 80% 88%, rgba(58, 131, 239, 0.1) 0%, rgba(58, 131, 239, 0) 68%);\n}\n\n.os-easel-veil {\n  pointer-events: none;\n  position: absolute;\n  inset: 0;\n  background: linear-gradient(\n    96deg,\n    #ffffff 0%,\n    #f9fbfe 38%,\n    rgba(249, 251, 254, 0.68) 54%,\n    rgba(249, 251, 254, 0.06) 80%,\n    rgba(249, 251, 254, 0) 100%\n  );\n}\n\n.os-easel-chrome {\n  position: relative;\n  z-index: 10;\n  display: flex;\n  flex-direction: column;\n  justify-content: space-between;\n  height: 100%;\n  padding: 28px 32px;\n}\n\n.os-easel-top {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n}\n\n.os-easel-brand {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n\n.os-easel-brand img {\n  width: 24px;\n  height: 24px;\n  display: block;\n  user-select: none;\n}\n\n.os-easel-brand-name {\n  font-size: 12px;\n  font-weight: 500;\n  letter-spacing: -0.01em;\n  color: rgba(20, 23, 31, 0.8);\n}\n\n.os-easel-ratio {\n  font-family: var(--os-mono);\n  font-size: 11px;\n  letter-spacing: 0.08em;\n  color: rgba(84, 91, 105, 0.6);\n}\n\n.os-easel-copy {\n  max-width: 56%;\n}\n\n.os-easel-heading {\n  margin: 0;\n  font-family: var(--os-serif);\n  font-size: 26px;\n  font-weight: 600;\n  line-height: 1.32;\n  letter-spacing: -0.01em;\n  color: var(--os-ink);\n}\n\n.os-easel-desc {\n  margin: 10px 0 0;\n  font-size: 14px;\n  line-height: 1.7;\n  color: var(--os-ink-2);\n}\n\n.os-easel-status {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  font-size: 12px;\n  color: var(--os-ink-3);\n}\n\n.os-easel-dot {\n  width: 6px;\n  height: 6px;\n  border-radius: 999px;\n  background: rgba(58, 131, 239, 0.65);\n}\n\n.os-empty-steps {\n  margin-top: 20px;\n  padding: 0 4px;\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 12px;\n}\n\n.os-empty-step-head {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.os-empty-step-num {\n  font-family: var(--os-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: var(--os-brand);\n}\n\n.os-empty-step-title {\n  font-size: 12px;\n  font-weight: 500;\n  color: var(--os-ink);\n}\n\n.os-empty-step-desc {\n  margin: 2px 0 0;\n  font-size: 12px;\n  line-height: 1.4;\n  color: var(--os-ink-3);\n}\n\n@container (max-width: 460px) {\n  .os-easel-chrome {\n    padding: 18px 20px;\n  }\n  .os-easel-copy {\n    max-width: 68%;\n  }\n  .os-easel-heading {\n    font-size: 19px;\n  }\n  .os-easel-desc {\n    font-size: 12px;\n    margin-top: 6px;\n  }\n  .os-empty-steps {\n    grid-template-columns: 1fr;\n    gap: 10px;\n  }\n}\n\n/* ── Live HTML Canvas Stage (matches Studio HtmlCanvasEditor.tsx) ── */\n.os-canvas-root {\n  position: relative;\n  height: 100%;\n  width: 100%;\n  overflow: hidden;\n  background: transparent;\n  user-select: none;\n  outline: none;\n}\n\n.os-stage-frame {\n  position: absolute;\n  overflow: hidden;\n  border-radius: 10px;\n  background: var(--os-paper);\n  box-shadow: var(--os-shadow-card);\n  transition: box-shadow 200ms ease;\n}\n\n.os-stage-iframe {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  border: 0;\n  background: transparent;\n  transform-origin: center center;\n  transition: opacity 180ms ease;\n}\n\n.os-stage-loading {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: var(--os-paper);\n  color: var(--os-ink-3);\n}\n\n/* ── Bottom SlideThumbStrip (matches Studio SlideThumbStrip.tsx) ── */\n.os-thumbstrip-anchor {\n  pointer-events: none;\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 12px;\n  z-index: 30;\n  display: flex;\n  justify-content: center;\n  padding: 0 20px;\n}\n\n.os-thumbstrip-bar {\n  pointer-events: auto;\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  max-width: 100%;\n  background: transparent;\n  border: 0;\n  padding: 0;\n  box-shadow: none;\n}\n\n.os-strip-scroll {\n  display: flex;\n  align-items: center;\n  gap: 4px;\n  min-width: 0;\n  overflow-x: auto;\n  padding: 2px 4px;\n  scrollbar-width: none;\n}\n\n.os-strip-scroll::-webkit-scrollbar {\n  display: none;\n}\n\n.os-thumb-btn {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  position: relative;\n  flex: none;\n  border-radius: 12px;\n  padding: 5px;\n  cursor: pointer;\n  opacity: 0.82;\n  transition: opacity 150ms ease, background-color 150ms ease;\n}\n\n.os-thumb-btn:hover {\n  background: var(--os-well);\n  opacity: 1;\n}\n\n.os-thumb-btn[data-active=\"true\"] {\n  background: transparent;\n  opacity: 1;\n}\n\n.os-thumb-viewport {\n  position: relative;\n  overflow: hidden;\n  border-radius: 8px;\n  border: 1px solid var(--os-line);\n  transition: border-color 150ms ease, box-shadow 150ms ease;\n}\n\n.os-thumb-btn:hover .os-thumb-viewport {\n  border-color: var(--os-line-strong);\n}\n\n.os-thumb-btn[data-active=\"true\"] .os-thumb-viewport {\n  border-color: transparent;\n  box-shadow: 0 0 0 2px var(--os-brand);\n}\n\n.os-thumb-iframe {\n  pointer-events: none;\n  position: absolute;\n  left: 0;\n  top: 0;\n  border: 0;\n  background: transparent;\n  transform-origin: top left;\n}\n\n.os-thumb-placeholder {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  width: 100%;\n  height: 100%;\n  font-family: var(--os-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: var(--os-ink-3);\n}\n\n.os-strip-divider {\n  width: 1px;\n  height: 20px;\n  background: var(--os-line);\n  margin: 0 2px;\n  flex: none;\n}\n\n.os-strip-action {\n  flex: none;\n}\n\n/* ── Reference Gallery (1:1 with Studio ReferenceGallery.tsx) ── */\n.os-gallery-scroll {\n  height: 100%;\n  width: 100%;\n  overflow-y: auto;\n  background: transparent;\n  padding: 16px 24px 28px;\n}\n\n.os-gallery-scroll::-webkit-scrollbar {\n  width: 6px;\n}\n\n.os-gallery-scroll::-webkit-scrollbar-thumb {\n  background: rgba(20, 23, 31, 0.14);\n  border-radius: 999px;\n}\n\n.os-gallery-empty {\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: center;\n  height: 100%;\n  padding: 0 32px;\n  text-align: center;\n}\n\n.os-gallery-empty-title {\n  margin: 0;\n  font-size: 14px;\n  font-weight: 500;\n  color: var(--os-ink);\n}\n\n.os-gallery-empty-desc {\n  margin: 6px 0 0;\n  max-width: 300px;\n  font-size: 12px;\n  line-height: 1.6;\n  color: var(--os-ink-3);\n}\n\n.os-gallery-inner {\n  max-width: 1040px;\n  margin: 0 auto;\n}\n\n.os-gallery-meta {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  margin-bottom: 16px;\n}\n\n.os-gallery-count {\n  font-size: 12px;\n  color: var(--os-ink-3);\n}\n\n.os-gallery-grid {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 20px;\n}\n\n@container (max-width: 540px) {\n  .os-gallery-scroll {\n    padding: 14px 14px 24px;\n  }\n  .os-gallery-grid {\n    grid-template-columns: 1fr;\n    gap: 16px;\n  }\n}\n\n.os-ref-card {\n  overflow: hidden;\n  border-radius: 16px;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  transition:\n    border-color 200ms ease,\n    transform 200ms var(--os-ease);\n}\n\n.os-ref-card:hover {\n  transform: translateY(-2px);\n  border-color: var(--os-line-strong);\n}\n\n.os-ref-media {\n  position: relative;\n  width: 100%;\n  aspect-ratio: 16 / 9;\n  overflow: hidden;\n  background: var(--os-well);\n  cursor: zoom-in;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n}\n\n.os-ref-media-btn {\n  appearance: none;\n  border: 0;\n  padding: 0;\n  display: block;\n}\n\n.os-ref-media img {\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  display: block;\n  transition: transform 300ms var(--os-ease);\n}\n\n.os-ref-card:hover .os-ref-media img {\n  transform: scale(1.018);\n}\n\n.os-ref-footer {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 12px;\n}\n\n.os-ref-label {\n  font-size: 12px;\n  color: var(--os-ink-3);\n}\n\n.os-ref-actions {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  transition: opacity 150ms ease;\n}\n\n@media (hover: hover) {\n  .os-ref-actions[data-pinned=\"false\"] {\n    opacity: 0;\n  }\n  .os-ref-card:hover .os-ref-actions,\n  .os-ref-card:focus-within .os-ref-actions {\n    opacity: 1;\n  }\n}\n\n.os-ref-btn {\n  appearance: none;\n  border: 0;\n  height: 28px;\n  padding: 0 10px;\n  border-radius: 8px;\n  background: var(--os-well);\n  color: var(--os-ink-2);\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  cursor: pointer;\n  transition:\n    background-color 150ms var(--os-ease),\n    color 150ms var(--os-ease),\n    transform 120ms var(--os-ease);\n}\n\n.os-ref-btn:hover {\n  background: var(--os-hover);\n  color: var(--os-ink);\n}\n\n.os-ref-btn:active {\n  transform: scale(0.985);\n}\n\n.os-ref-btn[data-copied=\"true\"] {\n  background: var(--os-brand-soft);\n  color: var(--os-brand-tag-ink);\n}\n\n/* Exploration pool */\n.os-explore-section {\n  width: 100%;\n}\n\n.os-explore-divider {\n  margin-top: 28px;\n  padding-top: 20px;\n  border-top: 1px solid var(--os-line);\n}\n\n.os-explore-head {\n  margin-bottom: 12px;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n}\n\n.os-explore-title {\n  font-size: 12px;\n  font-weight: 500;\n  color: var(--os-ink);\n}\n\n.os-explore-grid {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 16px;\n}\n\n@container (max-width: 720px) {\n  .os-explore-grid {\n    grid-template-columns: repeat(2, minmax(0, 1fr));\n  }\n}\n\n@container (max-width: 480px) {\n  .os-explore-grid {\n    grid-template-columns: 1fr;\n  }\n}\n\n.os-explore-name {\n  font-family: var(--os-mono);\n  font-size: 12px;\n  color: var(--os-ink-2);\n  overflow: hidden;\n  text-overflow: ellipsis;\n  white-space: nowrap;\n  min-width: 0;\n}\n\n.os-explore-opt {\n  font-size: 11px;\n  color: var(--os-ink-3);\n  flex: none;\n}\n\n/* ── Studio-matched Lightbox Modal ─────────────────────── */\n.os-lightbox-backdrop {\n  position: fixed;\n  inset: 0;\n  z-index: 9999;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  background: rgba(0, 0, 0, 0.76);\n  backdrop-filter: blur(6px);\n  padding: 24px;\n}\n\n.os-lightbox-stage {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  max-width: 90vw;\n  max-height: 90vh;\n}\n\n.os-lightbox-frame {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  overflow: hidden;\n  border-radius: 12px;\n}\n\n.os-lightbox-img {\n  max-width: 86vw;\n  max-height: 78vh;\n  border-radius: 12px;\n  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);\n  object-fit: contain;\n  display: block;\n}\n\n.os-lightbox-bar {\n  margin-top: 12px;\n  width: 100%;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 16px;\n  font-size: 12px;\n  color: rgba(255, 255, 255, 0.85);\n}\n\n.os-lightbox-info {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\n.os-lightbox-label {\n  font-weight: 500;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n.os-lightbox-counter {\n  font-family: var(--os-mono);\n  font-size: 11px;\n  font-variant-numeric: tabular-nums;\n  color: rgba(255, 255, 255, 0.55);\n  white-space: nowrap;\n}\n\n.os-lightbox-pager {\n  display: flex;\n  align-items: center;\n  gap: 2px;\n  padding: 2px;\n  border-radius: 999px;\n  border: 1px solid rgba(255, 255, 255, 0.15);\n  background: rgba(255, 255, 255, 0.1);\n  backdrop-filter: blur(8px);\n  overflow-x: auto;\n  max-width: 55vw;\n  scrollbar-width: none;\n}\n\n.os-lightbox-pager::-webkit-scrollbar {\n  display: none;\n}\n\n.os-lightbox-page-btn {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  height: 24px;\n  min-width: 26px;\n  padding: 0 6px;\n  border-radius: 999px;\n  font-family: var(--os-mono);\n  font-size: 11px;\n  font-weight: 500;\n  font-variant-numeric: tabular-nums;\n  color: rgba(255, 255, 255, 0.72);\n  cursor: pointer;\n  flex: none;\n  transition: background-color 140ms ease, color 140ms ease;\n}\n\n.os-lightbox-page-btn:hover {\n  color: #ffffff;\n}\n\n.os-lightbox-page-btn[data-active=\"true\"] {\n  background: var(--os-brand);\n  color: #ffffff;\n}\n\n.os-lightbox-close-pill {\n  appearance: none;\n  border: 0;\n  border-radius: 999px;\n  background: rgba(255, 255, 255, 0.15);\n  color: #ffffff;\n  padding: 4px 12px;\n  font: inherit;\n  font-size: 12px;\n  display: inline-flex;\n  align-items: center;\n  gap: 4px;\n  cursor: pointer;\n  flex: none;\n  transition: background-color 140ms ease;\n}\n\n.os-lightbox-close-pill:hover {\n  background: rgba(255, 255, 255, 0.25);\n}\n\n.os-lightbox-nav {\n  appearance: none;\n  position: absolute;\n  top: 50%;\n  transform: translateY(-50%);\n  z-index: 10;\n  width: 40px;\n  height: 40px;\n  border-radius: 999px;\n  border: 0;\n  background: rgba(255, 255, 255, 0.14);\n  color: #ffffff;\n  backdrop-filter: blur(8px);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  padding: 0;\n  transition: background-color 140ms ease, transform 120ms ease;\n}\n\n.os-lightbox-nav:hover {\n  background: rgba(255, 255, 255, 0.24);\n}\n\n.os-lightbox-nav:active {\n  transform: translateY(-50%) scale(0.95);\n}\n\n.os-lightbox-nav[data-dir=\"prev\"] {\n  left: 20px;\n}\n\n.os-lightbox-nav[data-dir=\"next\"] {\n  right: 20px;\n}\n\n/* ── Subtle Studio Pill Toast ─────────────────────────── */\n.os-toast {\n  pointer-events: none;\n  position: absolute;\n  right: 16px;\n  top: 12px;\n  z-index: 70;\n  border-radius: 999px;\n  border: 1px solid var(--os-line);\n  background: rgba(255, 255, 255, 0.95);\n  padding: 6px 14px;\n  font-size: 12px;\n  font-weight: 500;\n  color: var(--os-ink);\n  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);\n  backdrop-filter: blur(12px);\n}\n\n/* ── Spinner & Tab Title Chip ─────────────────────────── */\n@keyframes os-spin {\n  from {\n    transform: rotate(0deg);\n  }\n  to {\n    transform: rotate(360deg);\n  }\n}\n\n.os-spinner {\n  width: 13px;\n  height: 13px;\n  border: 1.6px solid currentColor;\n  border-right-color: transparent;\n  border-radius: 999px;\n  display: inline-block;\n  animation: os-spin 680ms linear infinite;\n}\n\n.oil-slide-title-chip {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n\n/* ── Fullscreen Presentation Overlay ──────────────────── */\n.os-canvas-fullscreen {\n  position: fixed !important;\n  inset: 0 !important;\n  z-index: 9999 !important;\n  width: 100vw !important;\n  height: 100vh !important;\n  background: #0b0d11 !important;\n}\n\n.os-canvas-fullscreen .os-stage-frame {\n  border-radius: 6px;\n  box-shadow:\n    0 24px 80px rgba(0, 0, 0, 0.55),\n    0 0 0 1px rgba(255, 255, 255, 0.08);\n}\n\n.os-fs-close {\n  position: fixed;\n  top: 16px;\n  right: 20px;\n  z-index: 10001;\n  width: 36px;\n  height: 36px;\n  border-radius: 999px;\n  border: 1px solid rgba(255, 255, 255, 0.15);\n  background: rgba(0, 0, 0, 0.55);\n  color: rgba(255, 255, 255, 0.82);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  backdrop-filter: blur(10px);\n  transition: background-color 140ms ease, color 140ms ease;\n}\n\n.os-fs-close:hover {\n  background: rgba(0, 0, 0, 0.8);\n  color: #ffffff;\n}\n\n.os-fs-controls {\n  position: fixed;\n  bottom: 16px;\n  left: 50%;\n  transform: translateX(-50%);\n  z-index: 10001;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  padding: 6px 12px;\n  border-radius: 999px;\n  border: 1px solid rgba(255, 255, 255, 0.12);\n  background: rgba(0, 0, 0, 0.65);\n  color: rgba(255, 255, 255, 0.9);\n  box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);\n  backdrop-filter: blur(12px);\n}\n\n.os-fs-btn {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  width: 28px;\n  height: 28px;\n  border-radius: 999px;\n  color: rgba(255, 255, 255, 0.85);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  cursor: pointer;\n  transition: background-color 140ms ease;\n}\n\n.os-fs-btn:hover:not(:disabled) {\n  background: rgba(255, 255, 255, 0.12);\n}\n\n.os-fs-btn:disabled {\n  opacity: 0.3;\n  cursor: not-allowed;\n}\n\n.os-fs-counter {\n  min-width: 54px;\n  text-align: center;\n  font-family: var(--os-mono);\n  font-size: 12px;\n  font-variant-numeric: tabular-nums;\n  letter-spacing: 0.04em;\n  color: rgba(255, 255, 255, 0.85);\n}\n\n.os-fs-divider {\n  width: 1px;\n  height: 16px;\n  background: rgba(255, 255, 255, 0.15);\n  margin: 0 2px;\n}\n\n.os-fs-exit {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  height: 28px;\n  padding: 0 10px;\n  border-radius: 999px;\n  color: rgba(255, 255, 255, 0.9);\n  font: inherit;\n  font-size: 12px;\n  font-weight: 500;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  cursor: pointer;\n  transition: background-color 140ms ease, color 140ms ease;\n}\n\n.os-fs-exit:hover {\n  background: rgba(255, 255, 255, 0.12);\n}\n\n.os-fs-exit[data-active=\"true\"] {\n  background: rgba(255, 255, 255, 0.92);\n  color: var(--os-ink);\n}\n\n/* ── Studio-matched Light Draft vs HTML Split-Curtain Compare ── */\n.os-compare-overlay {\n  position: absolute;\n  inset: 0;\n  z-index: 25;\n  user-select: none;\n  container-type: inline-size;\n}\n\n.os-compare-img {\n  pointer-events: none;\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  object-fit: cover;\n  display: block;\n}\n\n.os-compare-scrubber {\n  position: absolute;\n  inset: 0;\n  cursor: ew-resize;\n}\n\n.os-compare-divider {\n  pointer-events: none;\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  transform: translateX(-50%);\n}\n\n.os-compare-line {\n  width: 2px;\n  height: 100%;\n  background: var(--os-surface);\n  box-shadow:\n    0 0 0 1px rgba(20, 23, 31, 0.32),\n    0 2px 12px rgba(0, 0, 0, 0.28);\n}\n\n.os-compare-handle {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -50%);\n  width: 36px;\n  height: 36px;\n  border-radius: 999px;\n  background: var(--os-brand);\n  color: var(--os-surface);\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  box-shadow:\n    0 6px 20px rgba(20, 56, 128, 0.28),\n    0 0 0 2px rgba(255, 255, 255, 0.95);\n}\n\n/* Light bottom-corner badges matching Studio HtmlCanvasEditor.tsx */\n.os-compare-badge {\n  pointer-events: none;\n  position: absolute;\n  bottom: 12px;\n  border-radius: 8px;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  color: var(--os-ink-2);\n  padding: 4px 10px;\n  font-size: 12px;\n  font-weight: 500;\n  box-shadow: var(--os-shadow-btn);\n}\n\n.os-compare-badge-left {\n  left: 12px;\n}\n\n.os-compare-badge-right {\n  right: 12px;\n}\n\n@container (max-width: 640px) {\n  .os-compare-badge {\n    bottom: 52px;\n    padding: 3px 8px;\n    font-size: 11px;\n  }\n}\n\n.os-compare-empty {\n  pointer-events: none;\n  position: absolute;\n  left: 50%;\n  bottom: 56px;\n  transform: translateX(-50%);\n  border-radius: 8px;\n  border: 1px solid var(--os-line);\n  background: var(--os-surface);\n  color: var(--os-ink-2);\n  padding: 6px 12px;\n  font-size: 12px;\n  font-weight: 500;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  box-shadow: var(--os-shadow-btn);\n}\n\n.os-compare-controls {\n  position: absolute;\n  bottom: 12px;\n  left: 50%;\n  transform: translateX(-50%);\n  z-index: 30;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n\n.os-compare-segmented {\n  border: 1px solid var(--os-line);\n  box-shadow: var(--os-shadow-raised);\n}\n\n.os-compare-close {\n  width: 32px;\n  height: 32px;\n  padding: 0;\n  border-radius: 8px;\n  color: var(--os-ink-2);\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  box-shadow: var(--os-shadow-raised);\n  cursor: pointer;\n}\n\n.os-compare-close:hover {\n  color: var(--os-ink);\n}\n\n@media (prefers-reduced-motion: reduce) {\n  .os-workspace *,\n  .os-workspace *::before,\n  .os-workspace *::after {\n    transition-duration: 0.01ms !important;\n  }\n}\n");
		// src/client/index.tsx
		const TAB_ID = PACKAGE_NAME;
		const TAB_KIND = "oil-slide";
		function createLocaleStore(ctx) {
			const readLocale = () => {
				try {
					const runtime = readCtxService(ctx, "locale");
					return resolveUiLocale(runtime?.getSnapshot?.()?.active ?? runtime?.getLocale?.()?.active);
				} catch {
					return resolveUiLocale();
				}
			};
			return {
				subscribe: (listener) => {
					try {
						const runtime = readCtxService(ctx, "locale");
						if (typeof runtime?.subscribe === "function") return runtime.subscribe(listener);
					} catch {}
					return () => {};
				},
				getSnapshot: readLocale
			};
		}
		function createPreviewSignalStore() {
			let latest = null;
			const listeners = /* @__PURE__ */ new Set();
			return {
				subscribe: (listener) => {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				getSnapshot: () => latest,
				publish: (signal) => {
					latest = signal;
					for (const listener of listeners) listener();
				}
			};
		}
		function createRemoteReadyStore() {
			let tick = 0;
			const listeners = /* @__PURE__ */ new Set();
			return {
				subscribe: (listener) => {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				getSnapshot: () => tick,
				bump: () => {
					tick += 1;
					for (const listener of listeners) listener();
				}
			};
		}
		function OilSlideGuideIcon(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideIcon, {
				size: props.size ?? 18,
				className: props.className
			});
		}
		function OilSlideTabTitle() {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
				className: "oil-slide-title-chip",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideIcon, { size: 15 }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", { children: "Oil Slide" })]
			});
		}
		const reactModule = react.default;
		const ResolvedReactComponent = typeof react.Component === "function" ? react.Component : typeof reactModule?.Component === "function" ? reactModule.Component : typeof reactModule?.default?.Component === "function" ? reactModule.default.Component : void 0;
		const BaseComponent = ResolvedReactComponent ?? class {};
		var OilSlideErrorBoundary = class extends BaseComponent {
			state = {
				error: null,
				retryKey: 0
			};
			static getDerivedStateFromError(error) {
				return { error: error instanceof Error ? error : new Error(String(error)) };
			}
			componentDidCatch(error) {
				if (typeof console !== "undefined" && typeof console.error === "function") console.error("[dsh-oil-slide] Panel render error:", error);
			}
			render() {
				if (this.state.error !== null) {
					const isEn = this.props.locale === "en";
					return /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "os-workspace os-error-stage",
						"data-testid": "oil-slide-error-boundary",
						children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
							className: "os-error-card",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "os-error-title",
									children: isEn ? "Oil Slide preview hit a render error" : "Oil Slide 预览遇到渲染异常"
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("p", {
									className: "os-error-detail",
									children: this.state.error.message || String(this.state.error)
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
									type: "button",
									className: "os-btn-primary os-btn-sm",
									onClick: () => this.setState((prev) => ({
										error: null,
										retryKey: prev.retryKey + 1
									})),
									children: isEn ? "Reload preview" : "重新加载预览"
								})
							]
						})
					});
				}
				return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(react.Fragment, { children: this.props.children }, this.state.retryKey);
			}
		};
		function OilSlideTabContent({ sessionId, cwd, tabInfo, face, locale, remoteReadyTick, previewSignal }) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTab, {
				face,
				locale,
				remoteReadyTick,
				previewSignal,
				sessionId,
				workspaceRoot: cwd,
				onBindRefresh: tabInfo?.tab?.actions?.bindCommands ? (fn) => tabInfo.tab.actions.bindCommands({ refresh: fn }) : void 0,
				onOpenResource: tabInfo?.tab?.actions?.openResource ? (address) => tabInfo.tab.actions.openResource(address) : void 0
			});
		}
		function OilSlideTabWithHooks(props) {
			const tabInfo = props.useTabInfo();
			const cwd = props.useSessions((sessions) => props.sessionId !== void 0 ? sessions?.byId?.[props.sessionId]?.cwd : void 0);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabContent, {
				sessionId: props.sessionId,
				cwd,
				tabInfo,
				face: props.face,
				locale: props.locale,
				remoteReadyTick: props.remoteReadyTick,
				previewSignal: props.previewSignal
			});
		}
		function OilSlideTabWithSessionsOnly(props) {
			const cwd = props.useSessions((sessions) => props.sessionId !== void 0 ? sessions?.byId?.[props.sessionId]?.cwd : void 0);
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabContent, {
				sessionId: props.sessionId,
				cwd,
				face: props.face,
				locale: props.locale,
				remoteReadyTick: props.remoteReadyTick,
				previewSignal: props.previewSignal
			});
		}
		function OilSlideTabWithTabInfoOnly(props) {
			const tabInfo = props.useTabInfo();
			return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabContent, {
				sessionId: props.sessionId,
				tabInfo,
				face: props.face,
				locale: props.locale,
				remoteReadyTick: props.remoteReadyTick,
				previewSignal: props.previewSignal
			});
		}
		function OilSlideTabBody({ sessionId, useSessions, useTabInfo, face, localeStore, remoteReadyStore, previewSignalStore }) {
			const locale = (0, react.useSyncExternalStore)(localeStore.subscribe, localeStore.getSnapshot);
			const remoteReadyTick = (0, react.useSyncExternalStore)(remoteReadyStore.subscribe, remoteReadyStore.getSnapshot);
			const previewSignal = (0, react.useSyncExternalStore)(previewSignalStore.subscribe, previewSignalStore.getSnapshot);
			let content;
			if (useSessions !== void 0 && useTabInfo !== void 0) content = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabWithHooks, {
				sessionId,
				useSessions,
				useTabInfo,
				face,
				localeStore,
				remoteReadyStore,
				previewSignalStore,
				locale,
				remoteReadyTick,
				previewSignal
			});
			else if (useSessions !== void 0) content = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabWithSessionsOnly, {
				sessionId,
				useSessions,
				face,
				localeStore,
				remoteReadyStore,
				previewSignalStore,
				locale,
				remoteReadyTick,
				previewSignal
			});
			else if (useTabInfo !== void 0) content = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabWithTabInfoOnly, {
				sessionId,
				useTabInfo,
				face,
				localeStore,
				remoteReadyStore,
				previewSignalStore,
				locale,
				remoteReadyTick,
				previewSignal
			});
			else content = /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabContent, {
				sessionId,
				face,
				locale,
				remoteReadyTick,
				previewSignal
			});
			if (typeof ResolvedReactComponent === "function") return /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideErrorBoundary, {
				locale,
				children: content
			}, sessionId ?? "default");
			return content;
		}
		const inject = [
			"slots",
			"sidebarRight",
			"sidebarRightTabs",
			"remote"
		];
		function apply(ctx) {
			const localeStore = createLocaleStore(ctx);
			const remoteReadyStore = createRemoteReadyStore();
			const previewSignalStore = createPreviewSignalStore();
			const face = createOilSlideClientFace(ctx);
			ctx.effect(() => {
				remountPluginCss();
				return () => {
					releasePluginCss();
				};
			}, `${PACKAGE_NAME}: css`);
			if (typeof ctx.sidebarRightTabs?.register === "function") ctx.effect(() => ctx.sidebarRightTabs.register({
				id: TAB_ID,
				kind: TAB_KIND,
				priority: "extension",
				keepMounted: true,
				title: () => "Oil Slide",
				guide: [{
					id: "oil-slide",
					order: 25,
					title: () => "Oil Slide",
					description: () => tUi(localeStore.getSnapshot(), "guideDesc"),
					icon: OilSlideGuideIcon
				}]
			}), `${PACKAGE_NAME}: tab-type`);
			const slots = readCtxService(ctx, "slots");
			if (typeof slots?.inject === "function" && typeof slots?.register === "function") {
				const injectSlot = slots.inject.bind(slots);
				const registerSlot = slots.register.bind(slots);
				const BoundOilSlideTabBody = (props) => /* @__PURE__ */ (0, react_jsx_runtime.jsx)(OilSlideTabBody, {
					...props,
					face: props.face ?? face,
					localeStore: props.localeStore ?? localeStore,
					remoteReadyStore: props.remoteReadyStore ?? remoteReadyStore,
					previewSignalStore: props.previewSignalStore ?? previewSignalStore
				});
				ctx.effect(() => injectSlot("sidebar.right.pane.tab", () => registerSlot({
					name: "sidebar.right.pane.tab",
					key: TAB_ID,
					inject: () => ({
						face,
						localeStore,
						remoteReadyStore,
						previewSignalStore
					})
				}, BoundOilSlideTabBody)), `${PACKAGE_NAME}: tab-body`);
				ctx.effect(() => injectSlot("sidebar.right.pane.tab.title", () => registerSlot({
					name: "sidebar.right.pane.tab.title",
					key: TAB_ID
				}, OilSlideTabTitle)), `${PACKAGE_NAME}: tab-title`);
			}
			ctx.effect(async () => {
				const remote = readCtxService(ctx, "remote");
				if (typeof remote?.$mount !== "function") return () => {};
				const disposeRemote = await remote.$mount(TYPERT_REMOTE);
				if ((ctx.fiber?.state ?? 0) >= 5) {
					await disposeRemote();
					return () => {};
				}
				remoteReadyStore.bump();
				let stopped = false;
				let pollController = null;
				let lastSeq = -1;
				const runPreviewWatcher = async () => {
					while (!stopped && (ctx.fiber?.state ?? 0) < 5) {
						pollController = new AbortController();
						try {
							const res = await face.waitForPreviewSignal(lastSeq, {
								timeoutMs: 2e4,
								signal: pollController.signal
							});
							if (stopped) break;
							if (lastSeq < 0 || res.seq > lastSeq) lastSeq = res.seq;
							if (res.changed && res.signal !== null) {
								previewSignalStore.publish(res.signal);
								try {
									ctx.sidebarRight?.openTab(TAB_KIND);
								} catch {}
							}
						} catch {
							if (stopped) break;
							await new Promise((r) => setTimeout(r, 1500));
						}
					}
				};
				runPreviewWatcher();
				return async () => {
					stopped = true;
					pollController?.abort();
					await disposeRemote();
				};
			}, `${PACKAGE_NAME}: remote`);
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});
