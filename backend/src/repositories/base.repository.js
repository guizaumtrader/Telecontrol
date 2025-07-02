const database = require('../config/database');
const logger = require('../config/logger');

class BaseRepository {
  constructor(model) {
    this.model = model;
    // Não chama getClient() aqui - será chamado quando necessário
  }

  get prisma() {
    return database.getClient();
  }

  async create(data) {
    try {
      logger.database(`Creating new ${this.model}`, { data });
      const result = await this.prisma[this.model].create({
        data,
      });
      logger.database(`Created ${this.model} successfully`, { id: result.id });
      return result;
    } catch (error) {
      logger.error(`Error creating ${this.model}`, { error: error.message, data });
      throw error;
    }
  }

  async findById(id, include = {}) {
    try {
      logger.database(`Finding ${this.model} by ID`, { id });
      const result = await this.prisma[this.model].findUnique({
        where: { id },
        include,
      });
      
      if (!result) {
        logger.database(`${this.model} not found`, { id });
      }
      
      return result;
    } catch (error) {
      logger.error(`Error finding ${this.model} by ID`, { error: error.message, id });
      throw error;
    }
  }

  async findMany(options = {}) {
    try {
      const {
        where = {},
        include = {},
        orderBy = { createdAt: 'desc' },
        skip = 0,
        take = 50,
      } = options;

      logger.database(`Finding multiple ${this.model}`, { where, skip, take });

      const [items, total] = await Promise.all([
        this.prisma[this.model].findMany({
          where,
          include,
          orderBy,
          skip,
          take,
        }),
        this.prisma[this.model].count({ where }),
      ]);

      logger.database(`Found ${items.length} ${this.model}(s)`, { total });

      return {
        items,
        total,
        page: Math.floor(skip / take) + 1,
        totalPages: Math.ceil(total / take),
        hasNext: skip + take < total,
        hasPrev: skip > 0,
      };
    } catch (error) {
      logger.error(`Error finding multiple ${this.model}`, { error: error.message, options });
      throw error;
    }
  }

  async update(id, data) {
    try {
      logger.database(`Updating ${this.model}`, { id, data });
      
      const result = await this.prisma[this.model].update({
        where: { id },
        data: {
          ...data,
          updatedAt: new Date(),
        },
      });
      
      logger.database(`Updated ${this.model} successfully`, { id });
      return result;
    } catch (error) {
      logger.error(`Error updating ${this.model}`, { error: error.message, id, data });
      throw error;
    }
  }

  async delete(id) {
    try {
      logger.database(`Deleting ${this.model}`, { id });
      
      const result = await this.prisma[this.model].delete({
        where: { id },
      });
      
      logger.database(`Deleted ${this.model} successfully`, { id });
      return result;
    } catch (error) {
      logger.error(`Error deleting ${this.model}`, { error: error.message, id });
      throw error;
    }
  }

  async findFirst(where = {}, include = {}) {
    try {
      logger.database(`Finding first ${this.model}`, { where });
      
      const result = await this.prisma[this.model].findFirst({
        where,
        include,
      });
      
      if (!result) {
        logger.database(`${this.model} not found with criteria`, { where });
      }
      
      return result;
    } catch (error) {
      logger.error(`Error finding first ${this.model}`, { error: error.message, where });
      throw error;
    }
  }

  async count(where = {}) {
    try {
      logger.database(`Counting ${this.model}`, { where });
      
      const result = await this.prisma[this.model].count({ where });
      
      logger.database(`Counted ${result} ${this.model}(s)`, { where });
      return result;
    } catch (error) {
      logger.error(`Error counting ${this.model}`, { error: error.message, where });
      throw error;
    }
  }

  async upsert(where, create, update) {
    try {
      logger.database(`Upserting ${this.model}`, { where });
      
      const result = await this.prisma[this.model].upsert({
        where,
        create,
        update,
      });
      
      logger.database(`Upserted ${this.model} successfully`, { id: result.id });
      return result;
    } catch (error) {
      logger.error(`Error upserting ${this.model}`, { error: error.message, where });
      throw error;
    }
  }

  async transaction(operations) {
    try {
      logger.database(`Starting transaction for ${this.model}`);
      
      const result = await this.prisma.$transaction(operations);
      
      logger.database(`Transaction completed for ${this.model}`);
      return result;
    } catch (error) {
      logger.error(`Transaction failed for ${this.model}`, { error: error.message });
      throw error;
    }
  }
}

module.exports = BaseRepository; 