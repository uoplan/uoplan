import ExpoModulesCore
import UoplanEngineFFI

/// The Rust timetable engine (`packages/engine`), linked from `UoplanEngine.xcframework`.
public final class UoplanEngineModule: Module {
  public func definition() -> ModuleDefinition {
    Name("UoplanEngine")

    Class("NativeEngine", NativeEngine.self) {
      Constructor { () -> NativeEngine in
        NativeEngine()
      }

      Function("call") { (engine: NativeEngine, method: String, request: String) throws -> String in
        try engine.call(method, request)
      }
    }
  }
}

internal final class EngineException: GenericException<String>, @unchecked Sendable {
  override var reason: String { "engine: \(param)" }
}

/// One planner. JavaScript owns it, so it is released with its JavaScript object.
internal final class NativeEngine: SharedObject, @unchecked Sendable {
  private let handle = uoplan_engine_new()
  /// Calls on one planner must not overlap.
  private let lock = NSLock()

  deinit {
    uoplan_engine_free(handle)
  }

  func call(_ method: String, _ request: String) throws -> String {
    lock.lock()
    defer { lock.unlock() }

    var length = 0
    var ok: UInt32 = 0
    let bytes = Array(request.utf8)
    let answer = bytes.withUnsafeBufferPointer { input in
      uoplan_engine_call(handle, method, input.baseAddress, input.count, &length, &ok)
    }
    defer { uoplan_engine_free_buf(answer, length) }

    let text = String(decoding: UnsafeBufferPointer(start: answer, count: length), as: UTF8.self)
    if ok == 0 { throw EngineException(text) }
    return text
  }
}
