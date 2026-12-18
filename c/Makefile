CC = gcc
CFLAGS = -Wall -Wextra -Werror -std=c11 -O2
TARGET = food_rescue
SRC = food_rescue.c

.PHONY: all run clean

all: $(TARGET)

$(TARGET): $(SRC)
	$(CC) $(CFLAGS) $(SRC) -o $(TARGET)

run: $(TARGET)
	./$(TARGET)

clean:
	rm -f $(TARGET)
