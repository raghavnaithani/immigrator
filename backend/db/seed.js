const db = require('./database');

const seedData = async () => {
  db.serialize(() => {
    // Insert Mock Areas
    const insertArea = db.prepare('INSERT INTO areas (name, city, state, country, lat, lng) VALUES (?, ?, ?, ?, ?, ?)');
    insertArea.run('Downtown', 'San Francisco', 'CA', 'USA', 37.7749, -122.4194);
    insertArea.run('Brooklyn Heights', 'New York', 'NY', 'USA', 40.6960, -73.9933);
    insertArea.run('Domain', 'Austin', 'TX', 'USA', 30.4015, -97.7268);
    insertArea.finalize();

    // Insert Mock Scores
    const insertScore = db.prepare('INSERT INTO scores (area_id, safety, cost, infrastructure, sentiment, overall, confidence) VALUES (?, ?, ?, ?, ?, ?, ?)');
    // Downtown SF: Low safety, high cost, good infra
    insertScore.run(1, 4.5, 2.0, 8.5, 6.0, 5.25, 'High');
    // Brooklyn Heights: High safety, high cost, great infra
    insertScore.run(2, 8.5, 3.0, 9.0, 8.0, 7.12, 'High');
    // Domain Austin: Good safety, medium cost, good infra
    insertScore.run(3, 8.0, 6.5, 8.0, 7.5, 7.5, 'Medium');
    insertScore.finalize();

    // Insert Mock Cost Data
    const insertCost = db.prepare('INSERT INTO cost_data (area_id, avg_rent, trend, overpay_index) VALUES (?, ?, ?, ?)');
    insertCost.run(1, 3500, 'Overpriced', 15);
    insertCost.run(2, 4200, 'Overpriced', 20);
    insertCost.run(3, 2200, 'Fair', 5);
    insertCost.finalize();

    // Insert Mock Reviews
    const insertReview = db.prepare('INSERT INTO reviews (area_id, text, water_score, safety_score, sentiment) VALUES (?, ?, ?, ?, ?)');
    insertReview.run(1, 'Great transit but feels unsafe at night.', 8, 4, 'Neutral');
    insertReview.run(2, 'Beautiful area, amazing parks, but rent is insane.', 9, 9, 'Positive');
    insertReview.run(3, 'Very modern, lots of shops, but lacks character.', 9, 8, 'Positive');
    insertReview.finalize();

    console.log('Database seeded with synthetic data.');
  });
};

// Run seed if called directly
if (require.main === module) {
  setTimeout(() => {
    seedData();
  }, 1000); // Wait for tables to be created
}

module.exports = seedData;
