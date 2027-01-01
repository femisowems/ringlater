import XCTest
@testable import RingLater

final class PhoneNumberTests: XCTestCase {
    func testParsesTelLink() {
        let p = PhoneNumber(rawInput: "tel:+1-403-555-0148")
        XCTAssertEqual(p?.digits, "14035550148")
        XCTAssertEqual(p?.display, "+1 (403) 555-0148")
        XCTAssertEqual(p?.isEmergency, false)
    }
    func testEmergencyNeverIntercepted() {
        for code in ["911", "112", "211", "811"] {
            XCTAssertEqual(PhoneNumber(rawInput: "tel:\(code)")?.isEmergency, true, code)
        }
    }
    func testExtractFromSharedText() {
        let p = PhoneNumber.extract(from: "Call NorthPeak at (403) 555-0148 tomorrow")
        XCTAssertEqual(p?.display, "(403) 555-0148")
    }
    func testRejectsEmpty() {
        XCTAssertNil(PhoneNumber(rawInput: "tel:"))
        XCTAssertNil(PhoneNumber.extract(from: "no number here"))
    }
    func testRefShape() {
        XCTAssertTrue(Receipt.makeRef().hasPrefix("RL-"))
        XCTAssertEqual(Receipt.makeRef().count, 7)
    }
}
