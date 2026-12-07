namespace Test.CoreTests.Unit.Exceptions
{
    using global::Core.Exceptions;

    [Trait("Category", "Unit")]
    public class NotFoundExceptionTests
    {
        [Fact]
        public void Constructor_ConEntidadYClave_ArmaElMensaje()
        {
            var exception = new NotFoundException("Alerta", 42);

            exception.Message.Should().Be("No se encontró Alerta con identificador '42'.");
        }
    }
}
