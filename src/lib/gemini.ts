import { GoogleGenAI, Type, type FunctionDeclaration } from '@google/genai';

export const GEMINI_MODEL = 'gemini-4-hydrogen';

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const conciergeTools: FunctionDeclaration[] = [
  {
    name: 'create_service_request',
    description:
      'Create an authorized hotel guest service request (extra towels, drinking water, room cleaning, toiletries, laundry, wake-up call, late checkout inquiry, or reception assistance). Only call if the guest has a verified active stay.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description:
            'One of: housekeeping, water, towels, toiletries, laundry, maintenance, transport, reception, wakeup, late_checkout, other',
        },
        message: {
          type: Type.STRING,
          description: 'Clear description of what the guest requested.',
        },
        priority: {
          type: Type.STRING,
          description: 'One of: low, normal, high, urgent',
        },
      },
      required: ['category', 'message'],
    },
  },
  {
    name: 'request_taxi',
    description:
      'Submit a pending transportation or airport pickup/drop-off request for a verified guest. Clearly tell the guest it is pending confirmation by hotel reception.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceCategory: {
          type: Type.STRING,
          description: 'One of: airport_pickup, airport_dropoff, local_taxi, tourist_vehicle',
        },
        destination: {
          type: Type.STRING,
          description: 'Destination address or landmark.',
        },
        pickupDate: {
          type: Type.STRING,
          description: 'Date in YYYY-MM-DD format.',
        },
        pickupTime: {
          type: Type.STRING,
          description: 'Time in HH:MM format.',
        },
        passengers: {
          type: Type.INTEGER,
          description: 'Number of passengers.',
        },
      },
      required: ['serviceCategory', 'destination', 'pickupDate', 'pickupTime'],
    },
  },
  {
    name: 'report_maintenance',
    description:
      'Report a room maintenance issue (AC, Wi-Fi, water leak, electrical, bathroom, door lock) for a verified guest.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        issueType: {
          type: Type.STRING,
          description: 'One of: ac, electrical, water_leak, wifi, bathroom, lock, furniture, other',
        },
        description: {
          type: Type.STRING,
          description: 'Details of the maintenance issue.',
        },
        priority: {
          type: Type.STRING,
          description: 'One of: normal, high, urgent',
        },
      },
      required: ['issueType', 'description'],
    },
  },
];
