const { HNSWLib } = require('@langchain/community/vectorstores/hnswlib');
const { embeddings } = require('../services/aiService');
const path = require('path');
const fs = require('fs');

const vectorStorePath = path.resolve(__dirname, 'vectorstore');

const rawDocuments = [
  // Downtown SF
  {
    pageContent: "Downtown San Francisco has a lot of petty crime and car break-ins are common. The infrastructure is generally good, but older buildings have frequent water shutoffs. Public transport is excellent.",
    metadata: { area: "Downtown", city: "San Francisco", type: "review" }
  },
  {
    pageContent: "Culture in Downtown SF: Very fast-paced tech culture. Things that may surprise you: The sheer number of steep hills, and how cold the fog gets in the summer. What NOT to do: Do not leave any valuables visible in your car, even for 5 minutes.",
    metadata: { area: "Downtown", city: "San Francisco", type: "culture" }
  },
  {
    pageContent: "Laws in San Francisco: Rent control applies to many older buildings. You must pay a deposit equal to one month's rent. Strict recycling and composting laws are enforced with fines for non-compliance.",
    metadata: { area: "Downtown", city: "San Francisco", type: "laws" }
  },

  // Brooklyn Heights, NY
  {
    pageContent: "Brooklyn Heights is very safe and family-friendly. Infrastructure is quite old though, subway stations often flood during heavy rain and water pressure can be low in top-floor apartments.",
    metadata: { area: "Brooklyn Heights", city: "New York", type: "review" }
  },
  {
    pageContent: "Culture in Brooklyn Heights: Very historic, community-focused, and quiet compared to Manhattan. Things that may surprise you: The promenade offers the best views of the city. What NOT to do: Do not block the narrow brownstone stoops.",
    metadata: { area: "Brooklyn Heights", city: "New York", type: "culture" }
  },
  {
    pageContent: "Laws in New York: Tenants have strong rights and 30-day notice is required for eviction. A broker's fee (often 15% of annual rent) is commonly paid by the tenant. Noise ordinances are strict after 10 PM.",
    metadata: { area: "Brooklyn Heights", city: "New York", type: "laws" }
  },

  // Domain, Austin
  {
    pageContent: "The Domain in Austin is incredibly safe with private security. Infrastructure is brand new, no water issues. Crime is virtually non-existent here.",
    metadata: { area: "Domain", city: "Austin", type: "review" }
  },
  {
    pageContent: "Culture in Domain Austin: Feels like an outdoor mall. Very commercialized and upscale. Things that may surprise you: It's a bubble, not reflecting 'Weird Austin'. What NOT to do: Don't expect authentic local dive bars here.",
    metadata: { area: "Domain", city: "Austin", type: "culture" }
  },
  {
    pageContent: "Laws in Austin: Texas has no state income tax. Leases are typically 12 months with standard TAA forms. Landlords must fix A/C promptly during summer months as it's considered an essential service.",
    metadata: { area: "Domain", city: "Austin", type: "laws" }
  }
];

const seedVectorDB = async () => {
  console.log('Generating embeddings and seeding Vector DB. This may take a moment...');
  
  // Create store from documents
  const texts = rawDocuments.map(doc => doc.pageContent);
  const metadatas = rawDocuments.map(doc => doc.metadata);
  
  const vectorStore = await HNSWLib.fromTexts(texts, metadatas, embeddings);
  
  // Save to disk
  if (!fs.existsSync(vectorStorePath)) {
    fs.mkdirSync(vectorStorePath, { recursive: true });
  }
  await vectorStore.save(vectorStorePath);
  
  console.log(`Vector DB successfully created at ${vectorStorePath}`);
};

seedVectorDB().catch(console.error);
