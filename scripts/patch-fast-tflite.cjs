/**
 * Patches react-native-fast-tflite C++ TensorflowPlugin.cpp so dynamic dim-0
 * TFLite models (such as Google ISLR [-1, 543, 3]) automatically resize and
 * allocate tensors when called with any sequence length T (e.g. T=30).
 */
const fs = require('fs');
const path = require('path');

const target = path.join(
  __dirname,
  '..',
  'node_modules',
  'react-native-fast-tflite',
  'cpp',
  'TensorflowPlugin.cpp'
);

if (!fs.existsSync(target)) {
  console.log('[patch-fast-tflite] TensorflowPlugin.cpp not found, skipping.');
  process.exit(0);
}

let content = fs.readFileSync(target, 'utf8');
const marker = '// [SignBridge] Auto-resize dynamic dim-0 input tensor';

if (content.includes(marker)) {
  console.log('[patch-fast-tflite] Already patched.');
  process.exit(0);
}

const anchor = '    TypedArrayBase inputBuffer = getTypedArray(runtime, std::move(object));';
if (!content.includes(anchor)) {
  throw new Error('[patch-fast-tflite] Anchor not found in TensorflowPlugin.cpp');
}

const replacement = `${marker}
    TypedArrayBase inputBuffer = getTypedArray(runtime, std::move(object));
    int numDims = TfLiteTensorNumDims(tensor);
    if (numDims >= 2) {
      int currentBytes = static_cast<int>(TfLiteTensorByteSize(tensor));
      int incomingBytes = static_cast<int>(inputBuffer.byteLength(runtime));
      int dim0 = TfLiteTensorDim(tensor, 0);
      int perBatchBytes = dim0 > 0 ? currentBytes / dim0 : 0;
      if (incomingBytes != currentBytes && perBatchBytes > 0 && incomingBytes % perBatchBytes == 0) {
        std::vector<int> newDims(numDims);
        newDims[0] = incomingBytes / perBatchBytes;
        for (int d = 1; d < numDims; d++) {
          newDims[d] = TfLiteTensorDim(tensor, d);
        }
        TfLiteStatus resizeStatus = TfLiteInterpreterResizeInputTensor(
            _interpreter, static_cast<int>(i), newDims.data(), numDims);
        if (resizeStatus != kTfLiteOk) {
          throw jsi::JSError(runtime, "TFLite: Failed to resize dynamic input tensor!");
        }
        TfLiteStatus allocStatus = TfLiteInterpreterAllocateTensors(_interpreter);
        if (allocStatus != kTfLiteOk) {
          throw jsi::JSError(runtime, "TFLite: Failed to allocate tensors after resize!");
        }
        tensor = TfLiteInterpreterGetInputTensor(_interpreter, i);
      }
    }`;

content = content.replace(anchor, replacement);
fs.writeFileSync(target, content, 'utf8');
console.log('[patch-fast-tflite] Patched dynamic dim-0 resize into TensorflowPlugin.cpp.');

