const test = require('node:test');
const { assert } = require('./helpers');
const { snap } = require('../../src/riot/snapping.js');
const PTS = [[0, 0], [10, 0], [10, 10]];
test('bắt về điểm gần nhất trong bán kính', () => { assert.deepEqual(snap([9, 1], PTS, 3), [10, 0]); });
test('ngoài bán kính thì giữ nguyên', () => { assert.deepEqual(snap([50, 50], PTS, 3), [50, 50]); });
test('không có điểm', () => { assert.deepEqual(snap([1, 2], [], 5), [1, 2]); });
test('chọn điểm gần hơn trong hai ứng viên', () => { assert.deepEqual(snap([9, 9], PTS, 5), [10, 10]); });
