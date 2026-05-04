const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const areaRoutes = require('./routes/areaRoutes');
const chatRoutes = require('./routes/chatRoutes');
const checklistRoutes = require('./routes/checklistRoutes');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/areas', areaRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/checklist', checklistRoutes);

const PORT = process.env.PORT || 5001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
