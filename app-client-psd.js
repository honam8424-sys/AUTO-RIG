import { createClientLayerAlphaPixels, normalizeBounds, normalizeOpacity } from './app-client-alpha.js';
import {
  ascii,
  clampDimension,
  concat,
  int16,
  int32,
  pascalString,
  rawChannel,
  rawChannelFromPixels,
  uint8,
  uint16,
  uint32
} from './app-client-binary.js';

const SIGNATURE = '8BPS';
const RGB_CHANNELS = Object.freeze([
  { id: 0, value: 255 },
  { id: 1, value: 255 },
  { id: 2, value: 255 }
]);
const BLEND_MODES = Object.freeze({
  multiply: 'mul ',
  normal: 'norm',
  overlay: 'over',
  screen: 'scrn'
});

export function createClientPsdBinary({ width, height, layers }) {
  const safeWidth = clampDimension(width);
  const safeHeight = clampDimension(height);
  const safeLayers = Array.isArray(layers) ? layers : [];
  const layerRecords = safeLayers.map((layer) => createLayerRecord(layer, safeWidth, safeHeight));
  const channelData = layerRecords.flatMap((record) => record.channels.map((channel) => channel.data));
  const layerInfo = layerRecords.length > 0
    ? concat([
        int16(layerRecords.length),
        ...layerRecords.map((record) => record.record),
        ...channelData
      ])
    : new Uint8Array(0);
  const layerAndMaskInfo = layerInfo.length > 0
    ? concat([uint32(layerInfo.length), layerInfo, uint32(0)])
    : uint32(0);
  const compositeChannel = rawChannel(safeWidth * safeHeight, 255);

  return concat([
    header({ width: safeWidth, height: safeHeight }),
    uint32(0),
    uint32(0),
    uint32(layerAndMaskInfo.length),
    layerAndMaskInfo,
    uint16(0),
    compositeChannel,
    compositeChannel,
    compositeChannel
  ]);
}

function createLayerRecord(layer, width, height) {
  const bounds = normalizeBounds(layer?.mask?.bounds, width, height);
  const channels = [
    {
      id: -1,
      data: rawChannelFromPixels(createClientLayerAlphaPixels(layer, bounds.width, bounds.height, bounds))
    },
    ...RGB_CHANNELS.map((channel) => ({
      id: channel.id,
      data: rawChannel(bounds.width * bounds.height, channel.value)
    }))
  ];
  const channelInfo = channels.flatMap((channel) => [int16(channel.id), uint32(channel.data.length)]);
  const extraData = createLayerExtraData(layer?.adobeName || layer?.name || 'layer');

  return {
    channels,
    record: concat([
      int32(bounds.top),
      int32(bounds.left),
      int32(bounds.top + bounds.height),
      int32(bounds.left + bounds.width),
      uint16(channels.length),
      ...channelInfo,
      ascii('8BIM'),
      ascii(BLEND_MODES[layer?.blendMode] || BLEND_MODES.normal),
      uint8(normalizeOpacity(layer?.opacity)),
      uint8(0),
      uint8(0),
      uint8(0),
      uint32(extraData.length),
      extraData
    ])
  };
}

function createLayerExtraData(name) {
  return concat([uint32(0), uint32(0), pascalString(name)]);
}

function header({ width, height }) {
  return concat([
    ascii(SIGNATURE),
    uint16(1),
    new Uint8Array(6),
    uint16(3),
    uint32(height),
    uint32(width),
    uint16(8),
    uint16(3)
  ]);
}
