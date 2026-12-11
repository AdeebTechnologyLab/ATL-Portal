const mongoose = require('mongoose');
require('dotenv').config();

// Purana unique index (sourceTask_1) hata kar partial unique index banata hai.
// Reason: sourceTask hamesha null tha, isliye unique index 2nd project par
// E11000 duplicate key error deta tha: { sourceTask: null }
const fixFinanceProjectIndex = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
        console.log('Connected to MongoDB:', mongoose.connection.db.databaseName);

        const collection = mongoose.connection.collection('financeprojects');

        console.log('Indexes before:', JSON.stringify(await collection.indexes(), null, 2));

        try {
            await collection.dropIndex('sourceTask_1');
            console.log('Dropped old unique index: sourceTask_1');
        } catch (e) {
            if (e.codeName === 'IndexNotFound' || /index not found/i.test(e.message)) {
                console.log('sourceTask_1 already missing — skipping drop.');
            } else {
                throw e;
            }
        }

        await collection.createIndex(
            { sourceTask: 1 },
            {
                unique: true,
                name: 'sourceTask_partial_unique',
                partialFilterExpression: { sourceTask: { $type: 'objectId' } }
            }
        );
        console.log('Created partial unique index: sourceTask_partial_unique');

        console.log('Indexes after:', JSON.stringify(await collection.indexes(), null, 2));

        await mongoose.disconnect();
        console.log('Done.');
    } catch (error) {
        console.error('Failed to fix index:', error);
        process.exit(1);
    }
};

fixFinanceProjectIndex();
