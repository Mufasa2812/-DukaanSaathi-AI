import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSaleCommand } from '../public/voice-parser.js';

const products = [
  { id:'rice', name:'Rice', localName:'Chawal', unit:'kg' },
  { id:'milk', name:'Milk', localName:'Doodh', unit:'L' }
];

test('parses an English numeric sale command', () => {
  assert.deepEqual(parseSaleCommand('10 kilo chawal, ₹50 per kg', products), {
    productId:'rice', productName:'Chawal', quantity:10, unit:'kg', unitPrice:50, total:500
  });
});

test('parses Hindi product commands with numeric quantities and prices', () => {
  assert.deepEqual(parseSaleCommand('10 किलो चावल 50 रुपये किलो', products), {
    productId:'rice', productName:'Chawal', quantity:10, unit:'kg', unitPrice:50, total:500
  });
});

test('parses Marathi product commands with numeric quantities and prices', () => {
  assert.deepEqual(parseSaleCommand('2 किलो तांदूळ 50 रुपये किलो', products), {
    productId:'rice', productName:'Chawal', quantity:2, unit:'kg', unitPrice:50, total:100
  });
});

test('asks for a rate when only a product and quantity are provided', () => {
  assert.match(parseSaleCommand('10 kilo chawal', products).error, /need quantity and rate/i);
});

test('rejects a unit that does not match the product inventory unit', () => {
  assert.match(parseSaleCommand('2 litre chawal 50 rupees', products).error, /tracked in kg/i);
});

test('parses a litre-based milk sale', () => {
  assert.deepEqual(parseSaleCommand('4 litre doodh 60 rupees per litre', products), {
    productId:'milk', productName:'Doodh', quantity:4, unit:'L', unitPrice:60, total:240
  });
});
